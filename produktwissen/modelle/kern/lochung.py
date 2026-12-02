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
import copy
import json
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
        if self.versetzt:
            # bei versetzten Feldern liegen in jeder Reihe Zellecken im Raster px/2 (Kantenmitten bzw. Halbzellen)
            xs = {round(self.x0 + k * self.px / 2, 6) for k in range(2 * self.nx + 1)}
        else:
            xs = {round(self.x0 + i * self.px, 6) for i in range(self.nx + 1)}
        return sorted(xs)

    def beschreibung(self):
        return {"name": self.name, "x0": self.x0, "y0": self.y0, "nx": self.nx, "ny": self.ny, "px": self.px,
                "py": self.py, "versetzt": self.versetzt, "loch": self.loch, "anzahl": self.anzahl(),
                "breite": round(self.x1 - self.x0, 3), "hoehe": round(self.y1 - self.y0, 3),
                "offen_anteil": round(sum(offene_flaeche(l, self.px, self.py) for l in self._lochliste())
                                      / self.ny, 4)}

    def _lochliste(self):
        return list(self.loch) if isinstance(self.loch, (list, tuple)) else [self.loch] * self.ny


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

def _zellvorlage(px, py, loch_poly, mitten=False):
    """Triangulierung einer Zelle (4 Ecken, bei versetzten Feldern zusätzlich Mitte unten/oben + Lochkontur).

    Die Kantenmitten sind nötig, weil die Zellecken der Nachbarreihe dort liegen (sonst T-Stöße, offene Fläche).
    Trianguliert wird mit den 4 Ecken; die beiden Dreiecke an Unter-/Oberkante werden an der Mitte geteilt
    (keine Nulldreiecke). Rückgabe: 2D-Punkte, Dreiecke, Anzahl Lochpunkte, Anzahl Außenpunkte.
    """
    ecken = [(-px / 2, -py / 2), (px / 2, -py / 2), (px / 2, py / 2), (-px / 2, py / 2)]
    loch = geo.ccw(loch_poly)
    for x, y in loch:
        if abs(x) >= px / 2 - 1e-4 or abs(y) >= py / 2 - 1e-4:
            raise ValueError("Loch ragt bis an die Zellgrenze – Steg (Teilung minus Lochmaß) muss > 0 sein")
    nl = len(loch)
    tris = [tuple(t) for t in geo.triangulieren([ecken, list(reversed(loch))])]
    # Lochpunkte stehen in der Triangulierung in umgekehrter Reihenfolge -> zurück auf ccw-Indizes 4 + k
    tris = [tuple(i if i < 4 else 4 + (nl - 1 - (i - 4)) for i in t) for t in tris]
    if not mitten:
        return np.array(ecken + loch, dtype=np.float64), np.array(tris, dtype=np.int64), nl, 4
    # neue Nummerierung: 0 c0, 1 Mitte unten, 2 c1, 3 c2, 4 Mitte oben, 5 c3, ab 6 Loch
    um = {0: 0, 1: 2, 2: 3, 3: 5}
    neu = []
    for t in tris:
        t6 = tuple(um[i] if i < 4 else i + 2 for i in t)
        menge = set(t6)
        for (a, b, m) in ((0, 2, 1), (3, 5, 4)):
            if a in menge and b in menge:
                rest = [i for i in t6 if i not in (a, b)][0]
                k = t6.index(a)
                # Reihenfolge erhalten: a -> b -> rest bzw. b -> a -> rest
                if t6[(k + 1) % 3] == b:
                    neu += [(a, m, rest), (m, b, rest)]
                else:
                    neu += [(b, m, rest), (m, a, rest)]
                break
        else:
            neu.append(t6)
    aussen = [ecken[0], (0.0, -py / 2), ecken[1], ecken[2], (0.0, py / 2), ecken[3]]
    return np.array(aussen + loch, dtype=np.float64), np.array(neu, dtype=np.int64), nl, 6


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
    """Ecken/Flächen eines Feldes (alle Zellen, vorne + hinten + Lochwände) als numpy-Arrays.

    feld.loch darf eine Liste (eine Lochform je Reihe, z. B. verlaufende Durchmesser) sein.
    """
    if isinstance(feld.loch, (list, tuple)):
        teile = []
        for spez in {json.dumps(l, sort_keys=True) for l in feld.loch}:
            sp = json.loads(spez)
            reihen = {j for j, l in enumerate(feld.loch) if l == sp}
            f2 = copy.copy(feld)
            f2.loch, f2.nur_reihen = sp, reihen
            teile.append(_feld_arrays(f2, dicke, ebene, w0, versatz, lochwand))
        vs, fs, gs, basis = [], [], [], 0
        for v, f, g in teile:
            vs.append(v)
            fs.append(f + basis)
            gs.append(g)
            basis += len(v)
        return np.concatenate(vs), np.concatenate(fs), np.concatenate(gs)
    nur = getattr(feld, "nur_reihen", None)
    loch_poly = form_aus(feld.loch)
    pts, tris, nl, na = _zellvorlage(feld.px, feld.py, loch_poly, mitten=feld.versetzt)
    hpts, htris = _halbzelle(feld.px, feld.py)
    np_z = len(pts)

    mitten_voll, mitten_halb = [], []
    for j in range(feld.ny):
        if nur is not None and j not in nur:
            continue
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
            a = na + k
            b = na + (k + 1) % nl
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
    """Blech mit beliebig vielen Lochfeldern (`Feld`, `Wabenfeld`) und einzelnen Ausschnitten (Schloss, Griffmulde …).

    aussen:      2D-Umriss der Platte (mm)
    felder:      Liste von Feldern; dürfen sich nicht überlappen und müssen innerhalb des Umrisses liegen
    ausschnitte: weitere 2D-Polygone (einzelne Löcher), die kein Feld berühren
    Ablauf: Platte mit Feldkanten als Ausschnitt -> Zellen je Feld in numpy erzeugen und verschweißen ->
            nur Plattenecken und Feldrandecken in bmesh verschweißen (schnell auch bei > 50 000 Löchern).
    Rückgabe:    dict mit Feldbeschreibungen (für Extras/Prüfbericht)
    """
    loecher = [f.umriss() for f in felder] + list(ausschnitte)
    lok = bmesh.new()                       # frisches bmesh: Indizes lückenlos (siehe geo.einfuegen)
    geo.platte(lok, aussen, loecher, dicke, ebene, w0, versatz, ohne_wand=range(len(felder)))
    lok.verts.ensure_lookup_table()
    platten_ecken = list(lok.verts)
    rand_ecken = []
    for f in felder:
        if hasattr(f, "arrays"):
            verts, faces, groessen = f.arrays(dicke, ebene, w0, versatz, lochwand)
        else:
            verts, faces, groessen = _feld_arrays(f, dicke, ebene, w0, versatz, lochwand)
        if not len(verts):
            continue
        verts, faces = _schweissen(verts, faces)
        me = _mesh_aus_arrays("_lochfeld_tmp", verts, faces, groessen)
        # Randecken = Ecken an Kanten, die nur zu einer Fläche gehören
        kante_je_loop = np.zeros(len(me.loops), dtype=np.int32)
        me.loops.foreach_get("edge_index", kante_je_loop)
        kanten_zahl = np.bincount(kante_je_loop, minlength=len(me.edges))
        kanten_ecken = np.zeros(len(me.edges) * 2, dtype=np.int32)
        me.edges.foreach_get("vertices", kanten_ecken)
        rand_idx = set(kanten_ecken.reshape(-1, 2)[kanten_zahl == 1].ravel().tolist())
        basis = len(lok.verts)
        lok.from_mesh(me)
        bpy.data.meshes.remove(me)
        lok.verts.ensure_lookup_table()
        rand_ecken += [lok.verts[basis + i] for i in rand_idx]
    if zusammenfuegen and felder:
        bmesh.ops.remove_doubles(lok, verts=platten_ecken + rand_ecken, dist=1e-3 * S)  # 1 µm: über float32-Raster bei 2,5 m (0,24 µm)
    geo.einfuegen(bm, lok)
    return {"felder": [f.beschreibung() for f in felder], "loecher_gesamt": sum(f.anzahl() for f in felder)}


def lochreihe(bm, aussen_u0, v, anzahl, teilung, loch, dicke, ebene, w0, versatz=(0, 0, 0)):
    """Hilfsfunktion: einzelne Lochreihe als Ausschnittliste (z. B. Rasterleiste 25 mm). Gibt Polygone zurück."""
    poly = form_aus(loch)
    return [geo.verschieben2d(poly, aussen_u0 + i * teilung, v) for i in range(anzahl)]


# ---------------------------------------------------------------------------
# Wabenfeld: versetztes Gitter mit Sechseck-Zellen (Voronoi-Zellen), verzahnte Reihen
# ---------------------------------------------------------------------------

def _wabenzelle(px, py):
    """Voronoi-Zelle des versetzten Gitters (Nachbarn bei (±px, 0) und (±px/2, ±py)): Sechseck mit Spitze oben.

    Für py = px·√3/2 ist es das regelmäßige Sechseck mit Schlüsselweite px. Gültig für py > px/2.
    """
    if py <= px / 2 + 1e-9:
        raise ValueError("Wabenfeld: Reihenabstand py muss größer als px/2 sein")
    ys = (py * py - px * px / 4.0) / (2.0 * py)      # Höhe der Seitenecken
    yt = (px * px / 4.0 + py * py) / (2.0 * py)      # Höhe der Spitze
    return [(0.0, -yt), (px / 2, -ys), (px / 2, ys), (0.0, yt), (-px / 2, ys), (-px / 2, -ys)]


def _in_konvex(pt, poly, rand=1e-4):
    x, y = pt
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        kr = (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)
        laenge = math.hypot(x2 - x1, y2 - y1)
        if kr / laenge < rand:
            return False
    return True


def _schweissen(verts, faces_flat, raster=1e-5):
    """Verschweißt gleiche Ecken (numpy, Raster in m). Rückgabe: neue Ecken, umnummerierte Flächenliste."""
    schluessel = np.round(verts / raster).astype(np.int64)
    _, erste, inv = np.unique(schluessel, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    return verts[erste], inv[np.asarray(faces_flat, dtype=np.int64)]


def _randschleife(polys):
    """Außenkontur (gegen den Uhrzeigersinn) der Vereinigung lückenlos aneinanderliegender, ccw-Polygone.

    Kanten, die zweimal (gegenläufig) vorkommen, sind innen; die übrigen werden zu einer Schleife verkettet.
    """
    def k(p):
        return (round(p[0], 5), round(p[1], 5))

    kanten = {}
    for poly in polys:
        n = len(poly)
        for i in range(n):
            a, b = k(poly[i]), k(poly[(i + 1) % n])
            kanten[(a, b)] = kanten.get((a, b), 0) + 1
    rand = {a: b for (a, b) in kanten if (b, a) not in kanten}
    if not rand:
        return []
    start = min(rand)
    schleife, p = [start], rand[start]
    while p != start:
        schleife.append(p)
        p = rand.pop(p)
        if len(schleife) > len(kanten) + 2:
            raise RuntimeError("Feldkante nicht geschlossen (Zellen liegen nicht lückenlos aneinander)")
    # kollineare Zwischenpunkte bleiben bewusst erhalten (sie sind Zellecken und werden verschweißt)
    return schleife


class Wabenfeld:
    """Lochfeld mit verzahnten Reihen (Wabe/Rundloch 60°): Lochmitten im versetzten Gitter, Zellen = Sechsecke.

    x0, y0:  linke untere Lochmitte (mm) der ersten Reihe
    nx, ny:  Löcher in den geraden Reihen (0, 2, 4 …) und Anzahl Reihen
    px, py:  Lochteilung in der Reihe und Reihenabstand (regelmäßige Wabe: py = px·√3/2)
    ungerade: 'kuerzer' (nx−1 Löcher, symmetrisch zwischen den Löchern der Nachbarreihen) oder
              'gleich' (nx Löcher, um px/2 nach rechts versetzt)
    ausrichtung: 'reihen' (Reihen waagerecht in u) oder 'spalten' (um 90° gedreht: Reihen senkrecht in v)
    Die Feldkante folgt den Zellkanten (Zickzack), das umgebende Blech schließt dort exakt an.
    """

    versetzt = True

    def __init__(self, x0, y0, nx, ny, px, py, loch, ungerade="kuerzer", ausrichtung="reihen", name="WABE"):
        self.x0, self.y0, self.nx, self.ny = float(x0), float(y0), int(nx), int(ny)
        self.px, self.py = float(px), float(py)
        self.loch, self.ungerade, self.ausrichtung, self.name = loch, ungerade, ausrichtung, name
        zelle = _wabenzelle(self.px, self.py)
        for pt in form_aus(loch):
            if not _in_konvex(pt, zelle):
                raise ValueError("Loch ragt über die Wabenzelle – Steg muss > 0 sein")

    def _lokal(self):
        """Lochmitten im Reihen-System (u längs Reihe, v quer)."""
        out = []
        for j in range(self.ny):
            v = j * self.py
            if j % 2 == 0:
                out += [(i * self.px, v) for i in range(self.nx)]
            elif self.ungerade == "kuerzer":
                out += [((i + 0.5) * self.px, v) for i in range(self.nx - 1)]
            else:
                out += [((i + 0.5) * self.px, v) for i in range(self.nx)]
        return out

    def _abb(self, u, v):
        if self.ausrichtung == "spalten":
            return (self.x0 - v, self.y0 + u)          # 90° gegen den Uhrzeigersinn, Orientierung bleibt erhalten
        return (self.x0 + u, self.y0 + v)

    def lochmitten(self):
        return [self._abb(u, v) for u, v in self._lokal()]

    def anzahl(self):
        return len(self._lokal())

    def zellen(self):
        zelle = _wabenzelle(self.px, self.py)
        return [[self._abb(u + a, v + b) for a, b in zelle] for u, v in self._lokal()]

    def umriss(self):
        return _randschleife(self.zellen())

    def huelle(self):
        pts = [p for z in self.zellen() for p in z]
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        return min(xs), min(ys), max(xs), max(ys)

    def beschreibung(self):
        x0, y0, x1, y1 = self.huelle()
        return {"name": self.name, "art": "wabe", "erste_lochmitte": [self.x0, self.y0], "nx": self.nx,
                "ny": self.ny, "px": self.px, "py": self.py, "ungerade": self.ungerade,
                "ausrichtung": self.ausrichtung, "loch": self.loch, "anzahl": self.anzahl(),
                "breite": round(x1 - x0, 3), "hoehe": round(y1 - y0, 3),
                "offen_anteil": round(offene_flaeche(self.loch, self.px, 2 * self.py) * 2, 4)}

    def arrays(self, dicke, ebene, w0, versatz, lochwand=True):
        zelle = _wabenzelle(self.px, self.py)
        loch = geo.ccw(form_aus(self.loch))
        if self.ausrichtung == "spalten":
            zelle = [(-b, a) for a, b in zelle]
            loch = [(-b, a) for a, b in loch]
        nz, nl = len(zelle), len(loch)
        tris = np.array(geometry.tessellate_polygon([[Vector((x, y, 0)) for x, y in zelle],
                                                     [Vector((x, y, 0)) for x, y in reversed(loch)]]), dtype=np.int64)
        pts = np.array(zelle + loch, dtype=np.float64)
        m = np.array(self.lochmitten(), dtype=np.float64).reshape(-1, 2)
        n, npz = len(m), len(pts)
        uv = (pts[None, :, :] + m[:, None, :]).reshape(-1, 2)
        verts = np.concatenate([_uvw_zu_xyz(uv, w0, ebene, versatz), _uvw_zu_xyz(uv, w0 + dicke, ebene, versatz)])
        off = (np.arange(n) * npz)[:, None, None]
        fv = (tris[None, :, :] + off).reshape(-1, 3)
        fh = (tris[None, :, ::-1] + off).reshape(-1, 3) + n * npz
        flist, glist = [fv.ravel(), fh.ravel()], [np.full(len(fv), 3), np.full(len(fh), 3)]
        if lochwand:
            k = np.arange(nl)
            a, b = nz + k, nz + (k + 1) % nl
            o1 = (np.arange(n) * npz)[:, None]
            q = np.stack([a + o1, b + o1, b + o1 + n * npz, a + o1 + n * npz], axis=2).reshape(-1, 4)
            flist.append(q.ravel())
            glist.append(np.full(len(q), 4))
        return verts, np.concatenate(flist), np.concatenate(glist)


def wabenfeld_in_bereich(x0, y0, x1, y1, px, py, loch, ungerade="kuerzer", ausrichtung="reihen", name="WABE",
                         rand=0.0):
    """Größtes zentriertes Wabenfeld, dessen Zellen ganz im Bereich (abzüglich `rand`) liegen."""
    zelle = _wabenzelle(px, py)
    yt = max(b for _, b in zelle)
    if ausrichtung == "spalten":
        lang, quer = (y1 - y0) - 2 * rand, (x1 - x0) - 2 * rand
    else:
        lang, quer = (x1 - x0) - 2 * rand, (y1 - y0) - 2 * rand
    nx = int(math.floor(lang / px + 1e-6))
    ny = int(math.floor((quer - 2 * yt) / py + 1e-6)) + 1
    breite = nx * px
    hoehe = (ny - 1) * py + 2 * yt
    if ausrichtung == "spalten":
        cu0 = y0 + ((y1 - y0) - breite) / 2 + px / 2
        cv0 = x1 - ((x1 - x0) - hoehe) / 2 - yt
        return Wabenfeld(cv0, cu0, nx, ny, px, py, loch, ungerade, ausrichtung, name)
    cu0 = x0 + ((x1 - x0) - breite) / 2 + px / 2
    cv0 = y0 + ((y1 - y0) - hoehe) / 2 + yt
    return Wabenfeld(cu0, cv0, nx, ny, px, py, loch, ungerade, ausrichtung, name)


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
