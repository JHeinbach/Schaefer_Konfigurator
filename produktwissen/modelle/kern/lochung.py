"""Inhalt: Lochbleche mit exakter Teilung als echte Geometrie (zellweise, absturzsicher, auch >50 000 Löcher)
und als Alternative eine exakt kachelnde Alpha-Maske für leichte Web-Stufen (LOD).

Prinzip (Geometrie): Ein Lochfeld ist ein Rechteck aus nx × ny Zellen der Größe px × py. Jede Zelle ist ein
Quadrat/Rechteck mit genau einem Loch; die Zellen werden mit numpy vervielfältigt und an den Zellecken verschweißt.
Das übrige Blech (außerhalb der Felder) ist eine normale Platte, deren Ausschnitt exakt die Feldkante mit allen
Zellpunkten trägt -> geschlossene, wasserdichte Fläche ohne Boolean.

Versetzte Teilung (z. B. Rundloch 60°, Wabe): jede zweite Reihe ist um px/2 versetzt; sie beginnt und endet mit
einer halben, ungelochten Zelle, damit das Feld rechteckig bleibt (so sind gestanzte Lochfelder üblicherweise begrenzt).

Koordinaten: 2D (u, v) in der Plattenebene in mm (siehe geo.EBENEN), Dicke entlang w ab w0.
"""
import math

import bmesh
import bpy
import numpy as np
from mathutils import Vector, geometry

from . import geo

S = geo.S


# ---------------------------------------------------------------------------
# Lochformen (2D, um 0/0, gegen den Uhrzeigersinn)
# ---------------------------------------------------------------------------

def form_rund(d, seg=None):
    seg = seg or max(8, min(32, int(round(d * 2.2 / 4)) * 4))
    return geo.kreis(d / 2.0, seg, start=math.pi / seg)


def form_quadrat(a, r=0.0, seg=3):
    return geo.abgerundetes_rechteck(a, a, r, seg) if r > 0 else geo.rechteck(a, a)


def form_rechteck(b, h, r=0.0, seg=3):
    return geo.abgerundetes_rechteck(b, h, r, seg) if r > 0 else geo.rechteck(b, h)


def form_sechseck(sw, spitze_oben=True):
    return geo.sechseck(sw, spitze_oben=spitze_oben)


def form_langloch(laenge, breite, senkrecht=False, seg=6):
    return geo.langloch(laenge, breite, seg, senkrecht=senkrecht)


def form_aus(spez):
    """spez: dict {'form': 'rund'|'quadrat'|'rechteck'|'sechseck'|'langloch', ...} -> 2D-Polygon."""
    f = spez["form"]
    if f == "rund":
        return form_rund(spez["d"], spez.get("seg"))
    if f == "quadrat":
        return form_quadrat(spez["a"], spez.get("r", 0.0))
    if f == "rechteck":
        return form_rechteck(spez["b"], spez["h"], spez.get("r", 0.0))
    if f == "sechseck":
        return form_sechseck(spez["sw"], spez.get("spitze_oben", True))
    if f == "langloch":
        return form_langloch(spez["l"], spez["b"], spez.get("senkrecht", False), spez.get("seg", 6))
    raise ValueError(f"unbekannte Lochform {f}")


def offene_flaeche(spez, px, py):
    """Freier Querschnitt (Anteil 0..1) einer Lochung – zum Abgleich mit Herstellerangaben (z. B. 'ca. 80 % offen')."""
    return abs(geo.flaeche(form_aus(spez))) / (px * py)


# ---------------------------------------------------------------------------
# Feld-Beschreibung
# ---------------------------------------------------------------------------

class Feld:
    """Rechteckiges Lochfeld: linke untere Ecke (x0, y0), nx × ny Zellen mit Teilung px × py."""

    def __init__(self, x0, y0, nx, ny, px, py, loch, versetzt=False, erste_reihe_versetzt=False, name="FELD"):
        self.x0, self.y0, self.nx, self.ny, self.px, self.py = float(x0), float(y0), int(nx), int(ny), float(px), float(py)
        self.loch = loch                      # dict für form_aus
        self.versetzt = bool(versetzt)
        self.erste_reihe_versetzt = bool(erste_reihe_versetzt)
        self.name = name

    @property
    def x1(self):
        return self.x0 + self.nx * self.px

    @property
    def y1(self):
        return self.y0 + self.ny * self.py

    def reihe_versetzt(self, j):
        return self.versetzt and ((j % 2 == 1) != self.erste_reihe_versetzt)

    def lochmitten(self):
        out = []
        for j in range(self.ny):
            yc = self.y0 + (j + 0.5) * self.py
            if self.reihe_versetzt(j):
                for i in range(self.nx - 1):
                    out.append((self.x0 + (i + 1) * self.px, yc))
            else:
                for i in range(self.nx):
                    out.append((self.x0 + (i + 0.5) * self.px, yc))
        return out

    def anzahl(self):
        return len(self.lochmitten())

    def umriss(self):
        """Feldkante mit allen Zellpunkten (für den Plattenausschnitt; gegen den Uhrzeigersinn)."""
        xs_unten = self._kanten_x(0)
        xs_oben = self._kanten_x(self.ny - 1)
        ys = [self.y0 + j * self.py for j in range(self.ny + 1)]
        pts = [(x, self.y0) for x in xs_unten]
        pts += [(self.x1, y) for y in ys[1:]]
        pts += [(x, self.y1) for x in reversed(xs_oben[:-1])]
        pts += [(self.x0, y) for y in reversed(ys[1:-1])]
        return pts

    def _kanten_x(self, j):
        # Zellpunkte der Randreihe: normale Reihe x0 + i*px; versetzte Reihe x0, x1 und x0 + px/2 + i*px
        if self.reihe_versetzt(j):
            xs = {round(self.x0, 6), round(self.x1, 6)}
            xs |= {round(self.x0 + self.px / 2 + i * self.px, 6) for i in range(self.nx)}
        else:
            xs = {round(self.x0 + i * self.px, 6) for i in range(self.nx + 1)}
        return sorted(xs)

    def beschreibung(self):
        return {"name": self.name, "x0": self.x0, "y0": self.y0, "nx": self.nx, "ny": self.ny, "px": self.px,
                "py": self.py, "versetzt": self.versetzt, "loch": self.loch, "anzahl": self.anzahl(),
                "breite": round(self.x1 - self.x0, 3), "hoehe": round(self.y1 - self.y0, 3),
                "offen_anteil": round(offene_flaeche(self.loch, self.px, self.py), 4)}


def feld_zentriert(cx, cy, nx, ny, px, py, loch, versetzt=False, name="FELD"):
    return Feld(cx - nx * px / 2.0, cy - ny * py / 2.0, nx, ny, px, py, loch, versetzt, name=name)


def feld_in_bereich(x0, y0, x1, y1, px, py, loch, versetzt=False, name="FELD", zentrieren=True):
    """Größtes Feld mit ganzen Zellen im Bereich; zentriert oder an (x0, y0) bündig."""
    nx = int(math.floor((x1 - x0) / px + 1e-6))
    ny = int(math.floor((y1 - y0) / py + 1e-6))
    if zentrieren:
        return feld_zentriert((x0 + x1) / 2, (y0 + y1) / 2, nx, ny, px, py, loch, versetzt, name)
    return Feld(x0, y0, nx, ny, px, py, loch, versetzt, name=name)


def feld_aus_lochbild(lochbild_x0, lochbild_y0, nx, ny, px, py, loch, versetzt=False, name="FELD"):
    """Feld aus Katalogangabe 'erste Lochmitte bei (x, y), nx × ny Löcher, Teilung px × py'."""
    return Feld(lochbild_x0 - px / 2.0, lochbild_y0 - py / 2.0, nx, ny, px, py, loch, versetzt, name=name)


# ---------------------------------------------------------------------------
# Geometrie
# ---------------------------------------------------------------------------

def _zellvorlage(px, py, loch_poly):
    """Triangulierung einer Zelle (4 Ecken + Lochkontur). Rückgabe: 2D-Punkte, Dreiecke, Anzahl Lochpunkte."""
    aussen = [(-px / 2, -py / 2), (px / 2, -py / 2), (px / 2, py / 2), (-px / 2, py / 2)]
    loch = geo.ccw(loch_poly)
    for x, y in loch:
        if abs(x) >= px / 2 - 1e-4 or abs(y) >= py / 2 - 1e-4:
            raise ValueError("Loch ragt bis an die Zellgrenze – Steg (Teilung minus Lochmaß) muss > 0 sein")
    tris = geometry.tessellate_polygon([[Vector((x, y, 0)) for x, y in aussen],
                                        [Vector((x, y, 0)) for x, y in reversed(loch)]])
    pts = aussen + loch
    return np.array(pts, dtype=np.float64), np.array(tris, dtype=np.int64), len(loch)


def _halbzelle(px, py):
    pts = np.array([(-px / 4, -py / 2), (px / 4, -py / 2), (px / 4, py / 2), (-px / 4, py / 2)], dtype=np.float64)
    return pts, np.array([(0, 1, 2), (0, 2, 3)], dtype=np.int64)


def _uvw_zu_xyz(uv, w, ebene, versatz):
    u, v = uv[:, 0], uv[:, 1]
    ww = np.full_like(u, w)
    if ebene == "XZ":
        xyz = np.stack([u, ww, v], axis=1)
    elif ebene == "YZ":
        xyz = np.stack([ww, u, v], axis=1)
    else:
        xyz = np.stack([u, v, ww], axis=1)
    return (xyz + np.array(versatz, dtype=np.float64)) * S


def _mesh_aus_arrays(name, verts, faces_flat, groessen):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(verts))
    me.vertices.foreach_set("co", verts.astype(np.float32).ravel())
    me.loops.add(len(faces_flat))
    me.loops.foreach_set("vertex_index", np.asarray(faces_flat, dtype=np.int32))
    starts = np.concatenate([[0], np.cumsum(groessen)[:-1]]).astype(np.int32)
    me.polygons.add(len(groessen))
    me.polygons.foreach_set("loop_start", starts)
    me.polygons.foreach_set("loop_total", np.asarray(groessen, dtype=np.int32))
    me.update(calc_edges=True)
    me.validate(clean_customdata=False)
    return me


def _feld_arrays(feld, dicke, ebene, w0, versatz, lochwand=True):
    """Ecken/Flächen eines Feldes (alle Zellen, vorne + hinten + Lochwände) als numpy-Arrays."""
    loch_poly = form_aus(feld.loch)
    pts, tris, nl = _zellvorlage(feld.px, feld.py, loch_poly)
    hpts, htris = _halbzelle(feld.px, feld.py)
    np_z = len(pts)

    mitten_voll, mitten_halb = [], []
    for j in range(feld.ny):
        yc = feld.y0 + (j + 0.5) * feld.py
        if feld.reihe_versetzt(j):
            mitten_halb.append((feld.x0 + feld.px / 4, yc))
            mitten_halb.append((feld.x1 - feld.px / 4, yc))
            for i in range(feld.nx - 1):
                mitten_voll.append((feld.x0 + (i + 1) * feld.px, yc))
        else:
            for i in range(feld.nx):
                mitten_voll.append((feld.x0 + (i + 0.5) * feld.px, yc))
    mv = np.array(mitten_voll, dtype=np.float64).reshape(-1, 2)
    mh = np.array(mitten_halb, dtype=np.float64).reshape(-1, 2)

    vlist, flist, glist = [], [], []
    basis = 0
    # volle Zellen
    n = len(mv)
    if n:
        uv = (pts[None, :, :] + mv[:, None, :]).reshape(-1, 2)
        vorn = _uvw_zu_xyz(uv, w0, ebene, versatz)
        hinten = _uvw_zu_xyz(uv, w0 + dicke, ebene, versatz)
        vlist += [vorn, hinten]
        off = (np.arange(n) * np_z)[:, None, None]
        fv = (tris[None, :, :] + off).reshape(-1, 3)
        fh = (tris[None, :, ::-1] + off).reshape(-1, 3) + n * np_z
        flist += [fv.ravel(), fh.ravel()]
        glist += [np.full(len(fv), 3), np.full(len(fh), 3)]
        if lochwand:
            k = np.arange(nl)
            a = 4 + k
            b = 4 + (k + 1) % nl
            off1 = (np.arange(n) * np_z)[:, None]
            q = np.stack([a[None, :] + off1, b[None, :] + off1,
                          b[None, :] + off1 + n * np_z, a[None, :] + off1 + n * np_z], axis=2).reshape(-1, 4)
            flist.append(q.ravel())
            glist.append(np.full(len(q), 4))
        basis = 2 * n * np_z
    # halbe Zellen (versetzte Reihen)
    m = len(mh)
    if m:
        uv = (hpts[None, :, :] + mh[:, None, :]).reshape(-1, 2)
        vorn = _uvw_zu_xyz(uv, w0, ebene, versatz)
        hinten = _uvw_zu_xyz(uv, w0 + dicke, ebene, versatz)
        vlist += [vorn, hinten]
        off = (np.arange(m) * 4)[:, None, None] + basis
        fv = (htris[None, :, :] + off).reshape(-1, 3)
        fh = (htris[None, :, ::-1] + off).reshape(-1, 3) + m * 4
        flist += [fv.ravel(), fh.ravel()]
        glist += [np.full(len(fv), 3), np.full(len(fh), 3)]
    verts = np.concatenate(vlist) if vlist else np.zeros((0, 3))
    faces = np.concatenate(flist) if flist else np.zeros(0, dtype=np.int64)
    groessen = np.concatenate(glist) if glist else np.zeros(0, dtype=np.int64)
    return verts, faces, groessen


def lochblech(bm, aussen, felder=(), dicke=1.0, ebene="XZ", w0=0.0, versatz=(0.0, 0.0, 0.0), ausschnitte=(),
              lochwand=True, zusammenfuegen=True):
    """Blech mit beliebig vielen Lochfeldern und einzelnen Ausschnitten (Schloss, Griffmulde, Kabeldurchlass).

    aussen:      2D-Umriss der Platte (mm)
    felder:      Liste von `Feld`; dürfen sich nicht überlappen und müssen innerhalb des Umrisses liegen
    ausschnitte: weitere 2D-Polygone (einzelne Löcher), die kein Feld berühren
    Rückgabe:    dict mit Feldbeschreibungen (für Extras/Prüfbericht)
    """
    loecher = [f.umriss() for f in felder] + list(ausschnitte)
    vorher = len(bm.verts)
    geo.platte(bm, aussen, loecher, dicke, ebene, w0, versatz)
    for f in felder:
        verts, faces, groessen = _feld_arrays(f, dicke, ebene, w0, versatz, lochwand)
        if not len(verts):
            continue
        me = _mesh_aus_arrays("_lochfeld_tmp", verts, faces, groessen)
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    if zusammenfuegen:
        bm.verts.ensure_lookup_table()
        neu = bm.verts[vorher:]
        bmesh.ops.remove_doubles(bm, verts=list(neu), dist=1e-4 * S)
        flaechen = list({f for v in bm.verts[vorher:] if v.is_valid for f in v.link_faces})
        bmesh.ops.recalc_face_normals(bm, faces=flaechen)
    return {"felder": [f.beschreibung() for f in felder], "loecher_gesamt": sum(f.anzahl() for f in felder)}


def lochreihe(bm, aussen_u0, v, anzahl, teilung, loch, dicke, ebene, w0, versatz=(0, 0, 0)):
    """Hilfsfunktion: einzelne Lochreihe als Ausschnittliste (z. B. Rasterleiste 25 mm). Gibt Polygone zurück."""
    poly = form_aus(loch)
    return [geo.verschieben2d(poly, aussen_u0 + i * teilung, v) for i in range(anzahl)]


# ---------------------------------------------------------------------------
# Kiemen (gestanzte Lüftungsschlitze mit hochgedrückter Haube)
# ---------------------------------------------------------------------------

def kiemen(bm, mitten, laenge, breite, hub, dicke, ebene="XZ", w0=0.0, versatz=(0, 0, 0), richtung=-1, seg=8,
           senkrecht=False):
    """Hauben der Kiemen (die Schlitze selbst als `ausschnitte` an lochblech übergeben: kiemen_schlitze()).

    Haube = halbe Ellipsenschale über dem Schlitz, nach außen (richtung −1 = −w) um `hub` gedrückt, Enden offen
    zur Luftseite (unten) und angeformt oben – vereinfacht als Schale mit geschlossenen Flanken.
    """
    for (cu, cv) in mitten:
        pts = []
        for k in range(seg + 1):
            a = math.pi * k / seg
            pts.append((breite / 2 * math.cos(a), hub * math.sin(a)))
        # Schalenquerschnitt (Mittellinie) -> Blechquerschnitt
        quer = geo.blechquerschnitt(pts, dicke, innenradius=0.2, seg=1)
        bm2 = bmesh.new()
        geo.prisma(bm2, quer, laenge, ebene="XY", w0=-laenge / 2)
        # lokal: x = quer zur Schlitzlänge, y = Hub, z = Schlitzlänge -> in Plattenebene drehen
        me = bpy.data.meshes.new("_kieme")
        bm2.to_mesh(me)
        bm2.free()
        for vt in me.vertices:
            x, y, z = vt.co / S
            if senkrecht:
                u, v_, w = x, z, y
            else:
                u, v_, w = z, x, y
            ww = w0 + (richtung * w if richtung < 0 else dicke + w)
            xyz = geo.EBENEN[ebene](cu + u, cv + v_, ww)
            vt.co = Vector([(xyz[i] + versatz[i]) * S for i in range(3)])
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)


def kiemen_schlitze(mitten, laenge, breite, senkrecht=False):
    out = []
    for cu, cv in mitten:
        if senkrecht:
            out.append(geo.rechteck(breite, laenge, cu, cv))
        else:
            out.append(geo.rechteck(laenge, breite, cu, cv))
    return out


# ---------------------------------------------------------------------------
# Alpha-Maske (leichte Web-Stufe)
# ---------------------------------------------------------------------------

def _punkt_in_poly(px_, py_, poly):
    """Vektorisierter Punkt-in-Polygon-Test (gerade/ungerade-Regel)."""
    drin = np.zeros(px_.shape, dtype=bool)
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        bed = ((y1 > py_) != (y2 > py_))
        with np.errstate(divide="ignore", invalid="ignore"):
            xs = (x2 - x1) * (py_ - y1) / (y2 - y1 + 1e-30) + x1
        drin ^= bed & (px_ < xs)
    return drin


def maskenbild_np(feld, pixel_je_zelle=64, name=None):
    """Wie maskenbild(), ohne matplotlib."""
    reihen = 2 if feld.versetzt else 1
    bw = pixel_je_zelle
    bh = int(round(pixel_je_zelle * reihen * feld.py / feld.px))
    poly = form_aus(feld.loch)
    xs = (np.arange(bw) + 0.5) / bw * feld.px
    ys = (np.arange(bh) + 0.5) / bh * feld.py * reihen
    gx, gy = np.meshgrid(xs, ys)
    alpha = np.ones_like(gx)
    mitten = [(feld.px / 2, feld.py / 2)]
    if feld.versetzt:
        mitten += [(0.0, feld.py * 1.5), (feld.px, feld.py * 1.5)]
    for cx, cy in mitten:
        drin = _punkt_in_poly(gx, gy, [(x + cx, y + cy) for x, y in poly])
        alpha[drin] = 0.0
    px = np.ones((bh, bw, 4))
    px[..., 3] = alpha
    name = name or f"TEX_MASKE_{feld.name}"
    old = bpy.data.images.get(name)
    if old:
        bpy.data.images.remove(old)
    img = bpy.data.images.new(name, bw, bh, alpha=True)
    img.pixels.foreach_set(px.ravel())
    img.pack()
    return img


def maskenmaterial(feld, basis_material, name=None, pixel_je_zelle=64):
    """Kopie eines (Zonen-)Materials mit Alpha-Maske (alphaMode MASK). Name z. B. 'ZONE_DOOR_PERF'."""
    name = name or basis_material.name + "_PERF"
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = basis_material.copy()
        mat.name = name
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = maskenbild_np(feld, pixel_je_zelle)
    tex.interpolation = "Closest"
    nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    for attr, wert in (("surface_render_method", "DITHERED"), ("blend_method", "CLIP")):
        try:
            setattr(mat, attr, wert)
        except (AttributeError, TypeError):
            pass
    mat["alpha_maske"] = feld.beschreibung()
    return mat


def maskenflaeche(bm, feld, dicke, ebene="XZ", w0=0.0, versatz=(0, 0, 0)):
    """Feldfläche (vorn und hinten) mit UV = eine Kachel je Teilung (bzw. zwei Reihen bei Versatz)."""
    uv_lay = bm.loops.layers.uv.verify()
    reihen = 2 if feld.versetzt else 1
    ecken = [(feld.x0, feld.y0), (feld.x1, feld.y0), (feld.x1, feld.y1), (feld.x0, feld.y1)]
    out = []
    for w, umkehren in ((w0, False), (w0 + dicke, True)):
        vs = [bm.verts.new(geo._v(ebene, u, v, w, versatz)) for u, v in ecken]
        f = bm.faces.new(list(reversed(vs)) if umkehren else vs)
        for loop in f.loops:
            co = loop.vert.co
            idx = vs.index(loop.vert)
            u, v = ecken[idx]
            loop[uv_lay].uv = ((u - feld.x0) / feld.px, (v - feld.y0) / (feld.py * reihen))
        out.append(f)
    return out
