"""Inhalt: Grundformen und Objekt-Erzeugung (Eingaben in mm, Blender-Ausgabe in Metern).

Achsen (Blender): X = Breite (rechts +), Y = Tiefe (hinten +, Vorderseite zeigt nach −Y), Z = Höhe.
2D-Ebenen für Platten und Profile:
  'XZ'  Frontebene  (u = x, v = z, w = y)   – Türen, Rückwände, Fronten
  'YZ'  Seitenebene (u = y, v = z, w = x)   – Seitenwände
  'XY'  Grundriss   (u = x, v = y, w = z)   – Böden, Dächer, Fachböden
Alle Funktionen, die in ein bmesh schreiben, nehmen Weltkoordinaten in mm; `objekt()` legt den Ursprung
(Drehpunkt) fest und hängt das Teil in die Hierarchie.
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector, geometry

S = 0.001  # mm -> m

EBENEN = {
    "XZ": lambda u, v, w: (u, w, v),
    "YZ": lambda u, v, w: (w, u, v),
    "XY": lambda u, v, w: (u, v, w),
}


# ---------------------------------------------------------------------------
# 2D-Umrisse (mm, gegen den Uhrzeigersinn)
# ---------------------------------------------------------------------------

def flaeche(poly):
    """Vorzeichenbehaftete Fläche eines 2D-Polygons (positiv = gegen den Uhrzeigersinn)."""
    a = 0.0
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        a += x1 * y2 - x2 * y1
    return a / 2.0


def ccw(poly):
    return list(poly) if flaeche(poly) > 0 else list(reversed(poly))


def rechteck(b, h, cx=0.0, cy=0.0):
    return [(cx - b / 2, cy - h / 2), (cx + b / 2, cy - h / 2), (cx + b / 2, cy + h / 2), (cx - b / 2, cy + h / 2)]


def rechteck_ecken(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def abgerundetes_rechteck(b, h, r, seg=6, cx=0.0, cy=0.0):
    r = max(0.0, min(r, b / 2 - 1e-4, h / 2 - 1e-4))
    if r <= 1e-6:
        return rechteck(b, h, cx, cy)
    pts = []
    ecken = [(b / 2 - r, -h / 2 + r, -90), (b / 2 - r, h / 2 - r, 0), (-b / 2 + r, h / 2 - r, 90), (-b / 2 + r, -h / 2 + r, 180)]
    for x, y, a0 in ecken:
        for k in range(seg + 1):
            a = math.radians(a0 + 90.0 * k / seg)
            pts.append((cx + x + r * math.cos(a), cy + y + r * math.sin(a)))
    return pts


def kreis(r, seg=24, cx=0.0, cy=0.0, start=0.0):
    return [(cx + r * math.cos(start + 2 * math.pi * k / seg), cy + r * math.sin(start + 2 * math.pi * k / seg))
            for k in range(seg)]


def langloch(laenge, breite, seg=8, cx=0.0, cy=0.0, senkrecht=False):
    """Langloch: Gesamtlänge `laenge`, Breite `breite`, Halbkreise an den Enden (seg je Halbkreis)."""
    r = breite / 2.0
    gerade = max(0.0, laenge - breite) / 2.0
    pts = []
    for k in range(seg + 1):
        a = -math.pi / 2 + math.pi * k / seg
        pts.append((gerade + r * math.cos(a), r * math.sin(a)))
    for k in range(seg + 1):
        a = math.pi / 2 + math.pi * k / seg
        pts.append((-gerade + r * math.cos(a), r * math.sin(a)))
    if senkrecht:
        pts = [(-y, x) for x, y in pts]
    return [(cx + x, cy + y) for x, y in pts]


def sechseck(schluesselweite, cx=0.0, cy=0.0, spitze_oben=False):
    """Regelmäßiges Sechseck mit Schlüsselweite (Abstand paralleler Seiten)."""
    r = schluesselweite / 2.0 / math.cos(math.radians(30))
    start = 30.0 if spitze_oben else 0.0
    return [(cx + r * math.cos(math.radians(start + 60 * k)), cy + r * math.sin(math.radians(start + 60 * k)))
            for k in range(6)]


def verschieben2d(poly, dx, dy):
    return [(x + dx, y + dy) for x, y in poly]


def drehen2d(poly, winkel_grad, cx=0.0, cy=0.0):
    a = math.radians(winkel_grad)
    c, s = math.cos(a), math.sin(a)
    return [(cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c) for x, y in poly]


def ausrunden(pts, radius, seg=4, geschlossen=False):
    """Rundet die Ecken einer 2D-Polylinie (z. B. Biegeradius einer Blechkante)."""
    if radius <= 0 or len(pts) < 3:
        return [tuple(p) for p in pts]
    n = len(pts)
    idx = range(n) if geschlossen else range(1, n - 1)
    out = [] if geschlossen else [tuple(pts[0])]
    for i in idx:
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        a = (p1 - p0).normalized()
        b = (p2 - p1).normalized()
        theta = math.acos(max(-1.0, min(1.0, a.dot(b))))
        if theta < 1e-4:
            out.append(tuple(p1))
            continue
        d = radius * math.tan(theta / 2)
        d = min(d, (p1 - p0).length * 0.49, (p2 - p1).length * 0.49)
        r = d / math.tan(theta / 2)
        t1 = p1 - a * d
        kreuz = a.x * b.y - a.y * b.x
        nrm = Vector((-a.y, a.x)) if kreuz > 0 else Vector((a.y, -a.x))
        c = t1 + nrm * r
        t2 = p1 + b * d
        a1 = math.atan2(t1.y - c.y, t1.x - c.x)
        a2 = math.atan2(t2.y - c.y, t2.x - c.x)
        da = a2 - a1
        while da > math.pi:
            da -= 2 * math.pi
        while da < -math.pi:
            da += 2 * math.pi
        for k in range(seg + 1):
            w = a1 + da * k / seg
            out.append((c.x + r * math.cos(w), c.y + r * math.sin(w)))
    if not geschlossen:
        out.append(tuple(pts[-1]))
    return out


def blechquerschnitt(mittellinie, dicke, innenradius=1.0, seg=4):
    """Geschlossener Querschnitt eines gekanteten Blechs aus seiner Mittellinie (offene Polylinie, mm)."""
    cl = ausrunden(mittellinie, innenradius + dicke / 2.0, seg)
    n = len(cl)
    links, rechts = [], []
    for i in range(n):
        if i == 0:
            d = Vector(cl[1]) - Vector(cl[0])
        elif i == n - 1:
            d = Vector(cl[-1]) - Vector(cl[-2])
        else:
            d = (Vector(cl[i + 1]) - Vector(cl[i])).normalized() + (Vector(cl[i]) - Vector(cl[i - 1])).normalized()
        if d.length < 1e-9:
            d = Vector(cl[i]) - Vector(cl[i - 1])
        d.normalize()
        nrm = Vector((-d.y, d.x))
        p = Vector(cl[i])
        links.append(tuple(p + nrm * (dicke / 2)))
        rechts.append(tuple(p - nrm * (dicke / 2)))
    poly = links + rechts[::-1]
    sauber = []
    for p in poly:
        if not sauber or (Vector(p) - Vector(sauber[-1])).length > 1e-5:
            sauber.append(p)
    if (Vector(sauber[0]) - Vector(sauber[-1])).length < 1e-5:
        sauber.pop()
    return ccw(sauber)


# ---------------------------------------------------------------------------
# bmesh-Bausteine (Weltkoordinaten in mm)
# ---------------------------------------------------------------------------

def _v(ebene, u, v, w, versatz):
    x, y, z = EBENEN[ebene](u, v, w)
    return Vector(((x + versatz[0]) * S, (y + versatz[1]) * S, (z + versatz[2]) * S))


def punkt_in_poly(xs, ys, poly):
    """Vektorisierter Punkt-in-Polygon-Test (gerade/ungerade-Regel) für numpy-Arrays xs, ys."""
    import numpy as np
    drin = np.zeros(np.shape(xs), dtype=bool)
    p = np.asarray(poly, dtype=np.float64)
    x1, y1 = p[:, 0], p[:, 1]
    x2, y2 = np.roll(x1, -1), np.roll(y1, -1)
    for i in range(len(p)):
        bed = (y1[i] > ys) != (y2[i] > ys)
        with np.errstate(divide="ignore", invalid="ignore"):
            xs_k = (x2[i] - x1[i]) * (ys - y1[i]) / (y2[i] - y1[i] + 1e-300) + x1[i]
        drin ^= bed & (xs < xs_k)
    return drin


def triangulieren(schleifen):
    """Dreiecke (Indizes in die aneinandergehängten Schleifen) für Außenkontur schleifen[0] mit Löchern schleifen[1:].

    Robust auch bei langen Zickzack-Kanten (Wabenfelder): Constrained Delaunay (mathutils.geometry.delaunay_2d_cdt),
    Dreiecke außerhalb der Kontur oder in Löchern werden über ihren Schwerpunkt verworfen. Rückfall: Scanfill.
    """
    import numpy as np
    alle = [p for s in schleifen for p in s]
    kanten, i0 = [], 0
    for s in schleifen:
        n = len(s)
        kanten += [(i0 + i, i0 + (i + 1) % n) for i in range(n)]
        i0 += n
    try:
        erg = geometry.delaunay_2d_cdt([Vector(p) for p in alle], kanten, [], 0, 1e-7)
        out_v, _, out_f, orig_v = erg[0], erg[1], erg[2], erg[3]
        if len(out_v) != len(alle):
            raise ValueError("CDT hat Ecken ergänzt oder verschmolzen (Konturen berühren/schneiden sich)")
        abb = [o[0] if o else -1 for o in orig_v]
        if min(abb) < 0:
            raise ValueError("CDT-Ecke ohne Ursprung")
        tris = np.array([[abb[a] for a in f] for f in out_f if len(f) == 3], dtype=np.int64)
        P = np.asarray(alle, dtype=np.float64)
        c = P[tris].mean(axis=1)
        behalten = punkt_in_poly(c[:, 0], c[:, 1], schleifen[0])
        for loch in schleifen[1:]:
            behalten &= ~punkt_in_poly(c[:, 0], c[:, 1], loch)
        tris = tris[behalten]
        a, b, cc = P[tris[:, 0]], P[tris[:, 1]], P[tris[:, 2]]
        fl = (b[:, 0] - a[:, 0]) * (cc[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (cc[:, 0] - a[:, 0])
        tris[fl < 0] = tris[fl < 0][:, ::-1]
        return [tuple(t) for t in tris[np.abs(fl) > 1e-12].tolist()]
    except (ValueError, TypeError, IndexError):
        vecs = [[Vector((u, v, 0.0)) for u, v in s] for s in schleifen]
        return geometry.tessellate_polygon(vecs)


def platte(bm, aussen, loecher=(), dicke=1.0, ebene="XZ", w0=0.0, versatz=(0.0, 0.0, 0.0), ohne_wand=()):
    """Massive Platte aus 2D-Umriss mit Löchern. Löcher dürfen sich weder überlappen noch den Rand berühren.

    Für sehr viele gleichartige Löcher (über ca. 1500) `lochung.lochblech()` verwenden (zellweise, absturzsicher).
    Die Platte reicht in Normalenrichtung der Ebene von w0 bis w0 + dicke.
    ohne_wand: Indizes in `loecher`, deren Lochwand entfällt (dort schließt ein anderes Teil an, z. B. ein Lochfeld).
    """
    schleifen = [ccw(aussen)] + [list(reversed(ccw(l))) for l in loecher]
    dreiecke = triangulieren(schleifen)
    alle = [p for s in schleifen for p in s]
    vorn = [bm.verts.new(_v(ebene, u, v, w0, versatz)) for u, v in alle]
    hinten = [bm.verts.new(_v(ebene, u, v, w0 + dicke, versatz)) for u, v in alle]
    flaechen = []
    for a, b, c in dreiecke:
        try:
            flaechen.append(bm.faces.new((vorn[a], vorn[b], vorn[c])))
            flaechen.append(bm.faces.new((hinten[c], hinten[b], hinten[a])))
        except ValueError:
            pass
    i0 = 0
    for si, s in enumerate(schleifen):
        n = len(s)
        if si - 1 in ohne_wand:
            i0 += n
            continue
        for i in range(n):
            j = (i + 1) % n
            try:
                flaechen.append(bm.faces.new((vorn[i0 + i], vorn[i0 + j], hinten[i0 + j], hinten[i0 + i])))
            except ValueError:
                pass
        i0 += n
    bmesh.ops.recalc_face_normals(bm, faces=flaechen)
    return flaechen


def prisma(bm, poly, laenge, ebene="XY", w0=0.0, versatz=(0.0, 0.0, 0.0)):
    """Gerade Extrusion eines geschlossenen 2D-Polygons um `laenge` (mm) in Normalenrichtung der Ebene."""
    return platte(bm, poly, (), laenge, ebene, w0, versatz)


def profil(bm, mittellinie, dicke, laenge, ebene="XY", w0=0.0, versatz=(0.0, 0.0, 0.0), innenradius=1.0, seg=3):
    """Gekantetes Blechprofil (Mittellinie in der Ebene), über `laenge` extrudiert."""
    return prisma(bm, blechquerschnitt(mittellinie, dicke, innenradius, seg), laenge, ebene, w0, versatz)


def quader(bm, b, t, h, mitte=(0.0, 0.0, 0.0), fase=0.0, seg=2):
    """Quader mit Kantenlängen b (X), t (Y), h (Z) um `mitte` (mm); optional gefaste/gerundete Kanten."""
    res = bmesh.ops.create_cube(bm, size=1.0)
    vs = res["verts"]
    for vt in vs:
        vt.co = Vector(((vt.co.x * b + mitte[0]) * S, (vt.co.y * t + mitte[1]) * S, (vt.co.z * h + mitte[2]) * S))
    if fase > 0:
        kanten = list({e for vt in vs for e in vt.link_edges})
        bmesh.ops.bevel(bm, geom=kanten + vs, offset=fase * S, segments=seg, affect="EDGES", profile=0.5,
                        clamp_overlap=True)
    return vs


def quader_ecken(bm, x0, y0, z0, x1, y1, z1, fase=0.0, seg=2):
    return quader(bm, abs(x1 - x0), abs(y1 - y0), abs(z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
                  fase, seg)


def _achsmatrix(achse):
    if achse == "X":
        return Matrix.Rotation(math.radians(90), 4, "Y")
    if achse == "Y":
        return Matrix.Rotation(math.radians(-90), 4, "X")
    return Matrix.Identity(4)


def zylinder(bm, r, laenge, mitte=(0.0, 0.0, 0.0), achse="Z", seg=24, r2=None):
    """Zylinder/Kegelstumpf mit Mittelpunkt `mitte`, Länge entlang `achse` (X/Y/Z)."""
    r2 = r if r2 is None else r2
    res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r * S, radius2=r2 * S,
                                depth=laenge * S, matrix=_achsmatrix(achse))
    bmesh.ops.translate(bm, verts=res["verts"], vec=Vector(mitte) * S)
    return res["verts"]


def drehteil(bm, profil_rz, seg=24, mitte=(0.0, 0.0, 0.0), achse="Z"):
    """Rotationskörper aus (r, z)-Profil (mm); Profil vom Achsenpunkt unten zum Achsenpunkt oben = geschlossen."""
    m = _achsmatrix(achse).to_3x3()
    ringe = []
    for k in range(seg):
        a = 2 * math.pi * k / seg
        ringe.append([m @ Vector((r * math.cos(a), r * math.sin(a), z)) for r, z in profil_rz])
    vs = [[bm.verts.new((p + Vector(mitte)) * S) for p in ring] for ring in ringe]
    flaechen = []
    n = len(profil_rz)
    for k in range(seg):
        a, b = vs[k], vs[(k + 1) % seg]
        for i in range(n - 1):
            r0, r1 = profil_rz[i][0], profil_rz[i + 1][0]
            if r0 < 1e-6 and r1 < 1e-6:
                continue
            if r0 < 1e-6:
                quad = (a[i], b[i + 1], a[i + 1])
            elif r1 < 1e-6:
                quad = (a[i], b[i], a[i + 1])
            else:
                quad = (a[i], b[i], b[i + 1], a[i + 1])
            try:
                flaechen.append(bm.faces.new(quad))
            except ValueError:
                pass
    alle = [v for r in vs for v in r]
    bmesh.ops.remove_doubles(bm, verts=alle, dist=1e-7)
    flaechen = [f for f in flaechen if f.is_valid]
    bmesh.ops.recalc_face_normals(bm, faces=flaechen)
    return flaechen


def rohr(bm, ra, ri, laenge, mitte=(0.0, 0.0, 0.0), achse="Z", seg=24):
    """Rundrohr (Außenradius ra, Innenradius ri)."""
    profil_rz = [(ri, -laenge / 2), (ra, -laenge / 2), (ra, laenge / 2), (ri, laenge / 2), (ri, -laenge / 2)]
    return drehteil(bm, profil_rz[:-1] + [profil_rz[0]], seg, mitte, achse)


def ring(bm, ra, ri, dicke, mitte=(0.0, 0.0, 0.0), achse="Z", seg=32):
    return rohr(bm, ra, ri, dicke, mitte, achse, seg)


def kugel(bm, r, mitte=(0.0, 0.0, 0.0), seg=16):
    res = bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg // 2), radius=r * S)
    bmesh.ops.translate(bm, verts=res["verts"], vec=Vector(mitte) * S)
    return res["verts"]


def transformieren(bm, verts, matrix_mm):
    """Wendet eine 4x4-Matrix (Translationen in mm) auf Ecken an."""
    m = matrix_mm.copy()
    m.translation = m.translation * S
    bmesh.ops.transform(bm, matrix=m, verts=list(verts))


def einfuegen(ziel, quelle, matrix=None, normalen=True):
    """Überträgt ein (frisch gebautes) bmesh `quelle` – optional mit 4x4-Matrix (Meter) transformiert – in `ziel`
    und gibt `quelle` frei. Grund: Nach Löschungen (remove_doubles) füllt BMesh Speicherlücken mit neuen Ecken;
    Indexbereiche wie bm.verts[n0:] sind dann falsch. Darum jedes Teilstück getrennt bauen und hier einfügen.
    """
    if matrix is not None:
        bmesh.ops.transform(quelle, matrix=matrix, verts=list(quelle.verts))
    if normalen and len(quelle.faces):
        bmesh.ops.recalc_face_normals(quelle, faces=list(quelle.faces))
    me = bpy.data.meshes.new("_einfuegen_tmp")
    quelle.to_mesh(me)
    quelle.free()
    ziel.from_mesh(me)
    bpy.data.meshes.remove(me)


def drehung(winkel_grad, achse="Z", um=(0.0, 0.0, 0.0)):
    """4x4-Matrix: Drehung um eine Achse durch den Punkt `um` (mm)."""
    t = Matrix.Translation(Vector(um))
    return t @ Matrix.Rotation(math.radians(winkel_grad), 4, achse) @ t.inverted()


# ---------------------------------------------------------------------------
# UV
# ---------------------------------------------------------------------------

def uv_box(bm, massstab=1.0):
    """Würfelprojektion in Metern × massstab (für Struktur-/Normalkarten)."""
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for loop in f.loops:
            co = loop.vert.co
            if ax == 2:
                u, v = co.x, co.y
            elif ax == 1:
                u, v = co.x, co.z
            else:
                u, v = co.y, co.z
            loop[uv].uv = (u * massstab, v * massstab)


# ---------------------------------------------------------------------------
# Objekte
# ---------------------------------------------------------------------------

def _sammlung(name="SCHAEFER"):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
    return c


def objekt(name, bm, material=None, eltern=None, ursprung=None, extras=None, glatt_winkel=None, uv=True,
           sammlung="SCHAEFER"):
    """Erzeugt ein Mesh-Objekt aus einem bmesh (Weltkoordinaten in m).

    ursprung: Weltpunkt in mm, der zum Objektursprung (Drehpunkt) wird; Standard = Elternursprung bzw. Weltnullpunkt.
    eltern:   Elternobjekt (unverdreht zur Bauzeit); die Weltlage bleibt erhalten.
    material: bpy-Material oder Name eines vorhandenen Materials.
    """
    if uv:
        uv_box(bm)
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    _sammlung(sammlung).objects.link(ob)
    if ursprung is None and eltern is not None:
        ursprung_m = weltmatrix(eltern).translation.copy()
    elif ursprung is not None:
        ursprung_m = Vector(ursprung) * S
    else:
        ursprung_m = Vector((0, 0, 0))
    if ursprung_m.length > 0:
        me.transform(Matrix.Translation(-ursprung_m))
    ob.location = ursprung_m
    if material is not None:
        mat = bpy.data.materials.get(material) if isinstance(material, str) else material
        if mat is None:
            raise ValueError(f"Material fehlt: {material}")
        me.materials.append(mat)
    if glatt_winkel is not None:
        for p in me.polygons:
            p.use_smooth = True
        try:
            me.set_sharp_from_angle(angle=math.radians(glatt_winkel))
        except AttributeError:
            pass
    if eltern is not None:
        anhaengen(ob, eltern)
    if extras:
        for k, v in extras.items():
            ob[k] = v
    return ob


def leer(name, ort=(0.0, 0.0, 0.0), eltern=None, extras=None, groesse=0.05, sammlung="SCHAEFER"):
    """Leeres Objekt (Knoten, Anker, Bewegungsknoten) an Weltpunkt `ort` (mm)."""
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_size = groesse
    ob.empty_display_type = "PLAIN_AXES"
    _sammlung(sammlung).objects.link(ob)
    ob.location = Vector(ort) * S
    if eltern is not None:
        anhaengen(ob, eltern)
    if extras:
        for k, v in extras.items():
            ob[k] = v
    return ob


def weltmatrix(ob):
    """Weltmatrix aus der Elternkette berechnen (unabhängig davon, ob Blender sie schon aktualisiert hat)."""
    m = ob.matrix_basis.copy()
    while ob.parent is not None:
        m = ob.parent.matrix_basis @ ob.matrix_parent_inverse @ m
        ob = ob.parent
    return m


def anhaengen(ob, eltern):
    """Hängt `ob` unter `eltern`, ohne die Weltlage zu ändern."""
    welt = weltmatrix(ob)
    ob.parent = eltern
    ob.matrix_parent_inverse = Matrix.Identity(4)
    ob.matrix_basis = weltmatrix(eltern).inverted() @ welt


def welt_aktualisieren():
    bpy.context.view_layer.update()
