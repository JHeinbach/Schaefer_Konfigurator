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
    lok = bmesh.new()
    info = lochung.lochblech(lok, geo.rechteck_ecken(u0, v0, u1, v1), felder, t, "XY", 0.0, ausschnitte=ausschnitte)
    for seite, (h, rk) in kanten.items():
        q = kantenquerschnitt(t, r, h, rk)
        laengs_u = seite in ("v-", "v+")
        s0 = (u0 if laengs_u else v0)
        s1 = (u1 if laengs_u else v1)
        tmp = bmesh.new()
        geo.prisma(tmp, q, s1 - s0, "XY", s0)
        geo.einfuegen(lok, tmp, _seitenmatrix(seite, b, l))
    if ecken == "gefuellt":
        for su, sv in (("u-", "v-"), ("u+", "v-"), ("u-", "v+"), ("u+", "v+")):
            if su in kanten and sv in kanten:
                h = min(kanten[su][0], kanten[sv][0])
                x0 = 0.0 if su == "u-" else b - e
                y0 = 0.0 if sv == "v-" else l - e
                tmp = bmesh.new()
                geo.quader_ecken(tmp, x0, y0, 0.0, x0 + e, y0 + e, h)
                geo.einfuegen(lok, tmp)
    geo.einfuegen(bm, lok, matrix)
    return info


def _seitenmatrix(seite, b, l):
    """(x = n, y = w, z = s) einer Kantung -> (u, v, w) des Grundblechs (Meter)."""
    if seite == "v-":
        return Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    if seite == "v+":
        return Matrix(((0, 0, 1, 0), (-1, 0, 0, l * S), (0, 1, 0, 0), (0, 0, 0, 1)))
    if seite == "u-":
        return Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    return Matrix(((-1, 0, 0, b * S), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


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
    tmp = bmesh.new()
    geo.prisma(tmp, q, laenge, "XY", 0.0)
    geo.einfuegen(bm, tmp, matrix)


def wanne(bm, b, l, h, t, r=2.0, bord=0.0, matrix=None):
    """Auffang-/Bodenwanne: Boden + 4 Wände mit geschlossenen Ecken; optional nach außen gekanteter Rand `bord`."""
    kanten = {s_: (h, 0.0) for s_ in ("u-", "u+", "v-", "v+")}
    lok = bmesh.new()
    info = schale(lok, b, l, t, kanten, r, ecken="gefuellt")
    if bord > 0:
        for seite in ("u-", "u+", "v-", "v+"):
            lang = (b if seite in ("v-", "v+") else l) + 2 * bord
            tmp = bmesh.new()
            geo.prisma(tmp, geo.rechteck_ecken(-bord, h - t, 0.0, h), lang, "XY", -bord)  # (n, w): Rand außen
            geo.einfuegen(lok, tmp, _seitenmatrix(seite, b, l))
    geo.einfuegen(bm, lok, matrix)
    return info


def volumen_liter(b, l, h, t):
    """Nutzvolumen einer Wanne (Innenmaß, ohne Radien) in Litern – zum Abgleich mit Herstellerangaben (z. B. 20 l)."""
    return (b - 2 * t) * (l - 2 * t) * (h - t) / 1e6


# ---------------------------------------------------------------------------
# Mehrfach gekantetes Profil mit Lochbildern je Schenkel (z. B. Seitenwand mit Kastenprofil, Grundboden, Deckel)
# ---------------------------------------------------------------------------

def kantteil(bm, mittellinie, t, laenge, r=None, loecher=None, matrix=None, seg=4, schweiss=1e-3):
    """Blechteil aus einer Mittellinie (Querschnitt in der (n, w)-Ebene) über `laenge` entlang s extrudiert.

    mittellinie: [(n, w), …] Eckpunkte der Blechmitte (wie aus einem CAD-Schnitt abgelesen); an jeder inneren Ecke
                 entsteht eine Biegung mit Innenradius r (Standard r = t), auch 180°-Umschläge (Falz) sind möglich.
    loecher:     {schenkelindex: {"felder": [Feld/Wabenfeld], "ausschnitte": [Polygon]}} in Schenkelkoordinaten
                 (u = s entlang der Extrusion, v = Abstand vom Schenkel-Anfangspunkt mittellinie[i] Richtung i+1).
                 Löcher dürfen nicht in die Biegezone reichen.
    matrix:      Lage im Produkt: kanonisch x = n, y = w, z = s (siehe `lage`, Meter).
    Ergebnis ist geschlossen (wasserdicht): Schenkel und Biegungen werden an den Tangentenpunkten verschweißt.
    Rückgabe: Liste der Schenkel mit Länge, Anfang/Ende (v) – zur Kontrolle gegen das CAD.
    """
    import math
    from mathutils import Vector as V2
    r = t if r is None else r
    loecher = loecher or {}
    P = [V2((float(a), float(b))) for a, b in mittellinie]
    n = len(P)
    d = [(P[i + 1] - P[i]).normalized() for i in range(n - 1)]
    beschn = [0.0] * n          # Tangentenlänge an Ecke i
    boegen = []
    for i in range(1, n - 1):
        a, b = d[i - 1], d[i]
        kreuz = a.x * b.y - a.y * b.x
        winkel = math.atan2(abs(kreuz), a.dot(b))           # Umlenkwinkel 0…π
        if winkel < 1e-6:
            continue
        rm = r + t / 2
        tl = rm * math.tan(winkel / 2) if winkel < math.pi - 1e-3 else 0.0
        beschn[i] = tl
        links = kreuz > 0                                     # Drehsinn
        nrm_a = V2((-a.y, a.x)) if links else V2((a.y, -a.x))  # zeigt zum Biegemittelpunkt
        start = P[i] - a * tl
        mitte = start + nrm_a * rm
        boegen.append((i, mitte, start, winkel, links))
    lok = bmesh.new()
    schenkel = []
    for i in range(n - 1):
        L = (P[i + 1] - P[i]).length
        v0, v1 = beschn[i], L - beschn[i + 1]
        if v1 - v0 < 1e-6:
            schenkel.append({"i": i, "laenge": L, "v0": v0, "v1": v1, "flach": 0.0})
            continue
        spec = loecher.get(i, {})
        tmp = bmesh.new()
        lochung.lochblech(tmp, geo.rechteck_ecken(0.0, v0, laenge, v1), spec.get("felder", ()), t, "XY", -t / 2,
                          ausschnitte=spec.get("ausschnitte", ()))
        # Stirnwände an Biegungen entfernen (dort schließt der Bogen an)
        weg = []
        for f in tmp.faces:
            ys = [vt.co.y / S for vt in f.verts]
            zs = [vt.co.z / S for vt in f.verts]
            if max(abs(z) for z in zs) > t / 2 + 1e-6 or len(f.verts) < 3:
                continue
            for vv, bed in ((v0, i > 0 and beschn[i] > 0), (v1, i < n - 2 and beschn[i + 1] > 0)):
                if bed and all(abs(y - vv) < 1e-3 for y in ys):
                    weg.append(f)
        bmesh.ops.delete(tmp, geom=list(set(weg)), context="FACES_ONLY")
        di = d[i]
        nr = V2((-di.y, di.x))
        m = Matrix(((0, di.x, nr.x, P[i].x * S), (0, di.y, nr.y, P[i].y * S), (1, 0, 0, 0), (0, 0, 0, 1)))
        geo.einfuegen(lok, tmp, m, normalen=False)
        schenkel.append({"i": i, "laenge": round(L, 3), "v0": round(v0, 3), "v1": round(v1, 3)})
    for i, mitte, start, winkel, links in boegen:
        a = d[i - 1]
        nrm_a = V2((-a.y, a.x)) if links else V2((a.y, -a.x))
        k = max(2, int(math.ceil(seg * winkel / (math.pi / 2))))
        ringe = []
        for j in range(k + 1):
            phi = winkel * j / k * (1 if links else -1)
            rad = -nrm_a                                      # vom Mittelpunkt zum Startpunkt
            c, s_ = math.cos(phi), math.sin(phi)
            rr = V2((rad.x * c - rad.y * s_, rad.x * s_ + rad.y * c))
            pi_ = mitte + rr * r                                # Innen-/Außenfaser (bezogen auf den Bogen)
            pa_ = mitte + rr * (r + t)
            ringe.append((pi_, pa_))
        vs = []
        for pi_, pa_ in ringe:
            vs.append([lok.verts.new(Vector((p.x * S, p.y * S, z * S))) for p in (pi_, pa_) for z in (0.0, laenge)])
        flaechen = []
        for j in range(k):
            a0, b0 = vs[j], vs[j + 1]
            # Reihenfolge je Ecke: [innen s0, innen s1, außen s0, außen s1]
            flaechen.append(lok.faces.new((a0[0], a0[1], b0[1], b0[0])))   # Innenfaser
            flaechen.append(lok.faces.new((a0[2], b0[2], b0[3], a0[3])))   # Außenfaser
        flaechen.append(lok.faces.new([vs[j][0] for j in range(k + 1)] + [vs[j][2] for j in range(k, -1, -1)]))
        flaechen.append(lok.faces.new([vs[j][1] for j in range(k + 1)] + [vs[j][3] for j in range(k, -1, -1)]))
    bmesh.ops.remove_doubles(lok, verts=lok.verts[:], dist=schweiss * S)
    bmesh.ops.recalc_face_normals(lok, faces=lok.faces[:])
    geo.einfuegen(bm, lok, matrix, normalen=True)
    return schenkel
