"""Inhalt: Gekantete Blechteile aus einem Grundteil `schale` – Grundblech (mit Lochfeldern/Ausschnitten) und an jeder
Seite optional eine Kantung (Höhe, Innenradius, Rückkantung). Daraus: Türblatt, Seitenwand, Boden/Dach, Fachboden,
Rückwand, Schubladenkasten, Auffangwanne (Ecken geschlossen), Winkel und U-Profile.

Kanonisches Teilsystem (mm): u = Länge 1, v = Länge 2, Grundblech-Außenseite bei w = 0, Material w = 0…t,
Kantungen zeigen nach +w. Die Lage im Produkt bestimmt `lage(achse_u, achse_v, achse_w, ursprung)`.
Seiten: 'u-' (v = 0 … Kante bei u = 0), 'u+' (u = b), 'v-' (v = 0), 'v+' (v = l).
Eckfreischnitt: Kantungen enden um (r + t + e) vor der Ecke; Grundblech ist an gekanteten Seiten um denselben Betrag
eingerückt (dort beginnt die Biegezone, die zur Kantung gehört).
"""
import bmesh
from mathutils import Matrix, Vector

from . import geo, lochung

S = geo.S
E_GERADE = 0.8  # mm gerades Stück vor der Biegung, damit die Rundung vollen Radius hat


def lage(achse_u="X", achse_v="Z", achse_w="Y", ursprung=(0.0, 0.0, 0.0)):
    """4x4-Matrix (Meter) vom kanonischen Teilsystem in Weltkoordinaten. Achsen: 'X', '-X', 'Y', … ."""
    def vec(a):
        s = -1.0 if a.startswith("-") else 1.0
        return Vector({"X": (s, 0, 0), "Y": (0, s, 0), "Z": (0, 0, s)}[a.lstrip("-+").upper()])
    m = Matrix.Identity(4)
    for i, a in enumerate((achse_u, achse_v, achse_w)):
        v = vec(a)
        for r in range(3):
            m[r][i] = v[r]
    m.translation = Vector(ursprung) * S
    return m


def _einrueck(t, r):
    return r + t + E_GERADE


def kantenquerschnitt(t, r, hoehe, rueck=0.0, rueck_r=None):
    """Querschnitt (n = Abstand von der Außenkante nach innen, w = Höhe) einer Kantung inkl. Biegezone."""
    e = _einrueck(t, r)
    ml = [(e, t / 2), (t / 2, t / 2), (t / 2, hoehe - (t / 2 if rueck > 0 else 0.0))]
    if rueck > 0:
        ml.append((rueck, hoehe - t / 2))
    return geo.blechquerschnitt(ml, t, r if rueck_r is None else min(r, rueck_r), seg=4)


def schale(bm, b, l, t, kanten=None, r=1.0, felder=(), ausschnitte=(), matrix=None, ecken="frei"):
    """Baut ein gekantetes Blechteil ins bmesh.

    kanten: {'u-': hoehe | (hoehe, rueckkantung), …}; Höhe = Außenmaß ab Grundblech-Außenseite.
    felder/ausschnitte: Lochfelder (lochung.Feld/Wabenfeld) und Einzelausschnitte im (u, v)-System des Grundblechs.
    ecken: 'frei' (Eckfreischnitt) oder 'gefuellt' (Eckpfosten, z. B. verschweißte Wannenecke).
    Rückgabe: Info-dict (Lochfelder).
    """
    kanten = {k: (v if isinstance(v, (tuple, list)) else (v, 0.0)) for k, v in (kanten or {}).items() if v}
    e = _einrueck(t, r)
    u0 = e if "u-" in kanten else 0.0
    u1 = b - e if "u+" in kanten else b
    v0 = e if "v-" in kanten else 0.0
    v1 = l - e if "v+" in kanten else l
    vorher = len(bm.verts)
    info = lochung.lochblech(bm, geo.rechteck_ecken(u0, v0, u1, v1), felder, t, "XY", 0.0, ausschnitte=ausschnitte)
    for seite, (h, rk) in kanten.items():
        q = kantenquerschnitt(t, r, h, rk)
        laengs_u = seite in ("v-", "v+")
        s0 = (u0 if laengs_u else v0)
        s1 = (u1 if laengs_u else v1)
        n0 = len(bm.verts)
        geo.prisma(bm, q, s1 - s0, "XY", s0)
        bm.verts.ensure_lookup_table()
        neu = bm.verts[n0:]
        # (x = n, y = w, z = s) -> (u, v, w)
        if seite == "v-":
            m = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        elif seite == "v+":
            m = Matrix(((0, 0, 1, 0), (-1, 0, 0, l * S), (0, 1, 0, 0), (0, 0, 0, 1)))
        elif seite == "u-":
            m = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        else:
            m = Matrix(((-1, 0, 0, b * S), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        bmesh.ops.transform(bm, matrix=m, verts=list(neu))
    if ecken == "gefuellt":
        for su, sv in (("u-", "v-"), ("u+", "v-"), ("u-", "v+"), ("u+", "v+")):
            if su in kanten and sv in kanten:
                h = min(kanten[su][0], kanten[sv][0])
                x0 = 0.0 if su == "u-" else b - e
                y0 = 0.0 if sv == "v-" else l - e
                geo.quader_ecken(bm, x0, y0, 0.0, x0 + e, y0 + e, h)
    bm.verts.ensure_lookup_table()
    alle = list(bm.verts[vorher:])
    if matrix is not None:
        bmesh.ops.transform(bm, matrix=matrix, verts=alle)
    flaechen = list({f for v in alle for f in v.link_faces})
    bmesh.ops.recalc_face_normals(bm, faces=flaechen)
    return info


def winkel(bm, laenge, schenkel_a, schenkel_b, t, r=1.0, matrix=None):
    """L-Winkel: Querschnitt in (n, w) mit Schenkeln a (entlang n) und b (entlang w), Länge entlang s."""
    q = geo.blechquerschnitt([(schenkel_a, t / 2), (t / 2, t / 2), (t / 2, schenkel_b)], t, r)
    return _profil_stab(bm, q, laenge, matrix)


def u_profil(bm, laenge, breite, schenkel, t, r=1.0, matrix=None, rueck=0.0):
    """U- bzw. C-Profil (mit Rückkantung `rueck`), Öffnung nach +w."""
    ml = []
    if rueck:
        ml.append((t / 2 + rueck, schenkel - t / 2))
    ml += [(t / 2, schenkel - (t / 2 if rueck else 0)), (t / 2, t / 2), (breite - t / 2, t / 2),
           (breite - t / 2, schenkel - (t / 2 if rueck else 0))]
    if rueck:
        ml.append((breite - t / 2 - rueck, schenkel - t / 2))
    q = geo.blechquerschnitt(ml, t, r)
    return _profil_stab(bm, q, laenge, matrix)


def _profil_stab(bm, q, laenge, matrix):
    n0 = len(bm.verts)
    geo.prisma(bm, q, laenge, "XY", 0.0)
    bm.verts.ensure_lookup_table()
    neu = list(bm.verts[n0:])
    if matrix is not None:
        bmesh.ops.transform(bm, matrix=matrix, verts=neu)
    bmesh.ops.recalc_face_normals(bm, faces=list({f for v in neu for f in v.link_faces}))
    return neu


def wanne(bm, b, l, h, t, r=2.0, bord=0.0, matrix=None):
    """Auffang-/Bodenwanne: Boden + 4 Wände mit geschlossenen Ecken; optional nach außen gekanteter Rand `bord`."""
    kanten = {s: (h, 0.0) for s in ("u-", "u+", "v-", "v+")}
    info = schale(bm, b, l, t, kanten, r, ecken="gefuellt", matrix=None)
    if bord > 0:
        for seite in ("u-", "u+", "v-", "v+"):
            laengs_u = seite in ("v-", "v+")
            lang = (b if laengs_u else l) + 2 * bord
            q = geo.rechteck_ecken(-bord, h - t, 0.0, h)  # (n, w): Rand liegt außen (n < 0)
            n0 = len(bm.verts)
            geo.prisma(bm, q, lang, "XY", -bord)
            bm.verts.ensure_lookup_table()
            neu = bm.verts[n0:]
            if seite == "v-":
                m = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
            elif seite == "v+":
                m = Matrix(((0, 0, 1, 0), (-1, 0, 0, l * S), (0, 1, 0, 0), (0, 0, 0, 1)))
            elif seite == "u-":
                m = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
            else:
                m = Matrix(((-1, 0, 0, b * S), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
            bmesh.ops.transform(bm, matrix=m, verts=list(neu))
    if matrix is not None:
        bm.verts.ensure_lookup_table()
        bmesh.ops.transform(bm, matrix=matrix, verts=list(bm.verts))
    return info


def volumen_liter(b, l, h, t):
    """Nutzvolumen einer Wanne (Innenmaß, ohne Radien) in Litern – zum Abgleich mit Herstellerangaben (z. B. 20 l)."""
    return (b - 2 * t) * (l - 2 * t) * (h - t) / 1e6
