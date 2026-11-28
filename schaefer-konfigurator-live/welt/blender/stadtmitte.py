# =====================================================================
# SCHÄFER Produktwelt – Stadtmitte am Nordufer: Straßenraum (Ausbau 11/2026, nach Referenzbildern)
# ---------------------------------------------------------------------
# Inhalt
#   1. Bauwerke: Bogenbrücke der Mittelachse, Uferkreisel
#   2. Alleen und Leuchten an Boulevard, Uferstraßen und Wohnwegen, Ufergrün am Südufer, Hangwald
#   3. Ablauf (welt.py ruft baue(W) nach dem Ufer-Quartier auf)
# Lage, Straßen und Bezirke: karte.py (Abschnitt 3c); Gebäude der Bezirke: ansichten.py (Abschnitt 2c);
# Gebäude-Bausteine: assets/stadtkern/stadtkern.py.
# =====================================================================
import math

import karte as K

ALLEEN = {   # Straße → (Baumabstand m, Abstand zur Achse m, Leuchten ja/nein)
    'boulevard': (12.0, 10.6, True), 'mittelachse': (14.0, 7.6, False),
    'ufer_west': (13.0, 8.4, True), 'ufer_mitte': (13.0, 8.4, True), 'ufer_ost': (14.0, 8.4, True),
    'gewerbe': (15.0, 7.4, False),
    'wohnweg_sued': (22.0, 5.4, False), 'wohnweg_mitte': (22.0, 5.4, False), 'wohnweg_nord': (22.0, 5.4, False),
    'wohnweg_quer': (16.0, 5.4, True),
}


# ---------- 1. Bauwerke ----------
def bauwerke(W, coll):
    x = K.MITTE_X
    y = K.fluss_y(x)
    W.instanz('sk_bogenbruecke', (x, y, 1.36), 0.0, coll, 1.0, 'mitte_bogenbruecke')
    for k, (kx, ky) in enumerate(K.KREISEL_MITTE):
        W.instanz('zk_kreisverkehr', (kx, ky, W.strassen_hoehe(kx, ky) + 0.24), 0.0, coll, 1.0, f'mitte_kreisel_{k}')
    for s in (-1, 1):   # Leuchten auf der Brücke
        for k in range(4):
            W.instanz('zk_leuchte', (x + s * 6.6, y - 30 + k * 20, 1.56), 90.0 * s, coll, 1.0, f'bruecke_leuchte_{s}_{k}')


# ---------- 2. Alleen und Leuchten ----------
_BOXEN = []


def _boxen(W):
    for name in ('bezirk_stadt', 'bezirk_altstadt', 'bezirk_wohnpark', 'bezirk_sportpark', 'bezirk_rechenzentrum'):
        c = W.bpy.data.collections.get(name)
        if c:
            _BOXEN.extend(b for b in W.umrisse_2d(c) if (b[2] - b[0]) * (b[3] - b[1]) > 6)


def _frei(W, x, y, rand):
    if any(b[0] - 3.5 < x < b[2] + 3.5 and b[1] - 3.5 < y < b[3] + 3.5 for b in _BOXEN):
        return False
    if any(math.hypot(x - kx, y - ky) < 30.0 for (kx, ky) in K.KREISEL_MITTE):
        return False
    if K.fluss_abstand(x, y) < K.FLUSS_BREITE / 2 + 20:
        return False
    if K.strassen_abstand(x, y) < rand:
        return False
    return True


def alleen(W, coll):
    n_b = n_l = 0
    for name, (abstand, quer, leuchten) in ALLEEN.items():
        if name not in K.STRASSEN:
            continue
        pkte, breite, _ = K.STRASSEN[name]
        lin = K.Linie(pkte, 4.0)
        s = abstand * 0.5
        k = 0
        while s < lin.L - 4.0:
            for seite in (-1, 1):
                (px, py), w = lin.quer(s, seite * quer)
                if not _frei(W, px, py, quer - breite / 2 - 1.2):
                    continue
                z = W.H(px, py) - 0.15
                W.instanz(f'baum_strasse_{1 + (k + (seite > 0)) % 2}', (px, py, z), k * 41.0, coll, 1.0,
                          f'allee_{name}_{k}_{seite}')
                n_b += 1
                if leuchten and k % 2 == 0:
                    (lx, ly), _ = lin.quer(s + abstand / 2, seite * (breite / 2 + 1.0))
                    if _frei(W, lx, ly, 0.2):
                        W.instanz('zk_leuchte', (lx, ly, W.strassen_hoehe(lx, ly) + 0.16),
                                  math.degrees(w) + (0.0 if seite > 0 else 180.0), coll, 1.0, f'leuchte_{name}_{k}_{seite}')
                        n_l += 1
            s += abstand
            k += 1
    print(f'  Stadtmitte: {n_b} Alleebäume, {n_l} Leuchten')


def ufergruen(W, coll):
    """Südufer gegenüber der Mitte: lockere Baumreihe zwischen Bahn und Wasser, Büsche an der Böschung."""
    n = 0
    for k in range(int((700 + 480) / 13)):
        x = -480 + k * 13.0
        for d, typ in ((-31.0, f'baum_buche_{1 + k % 3}'), (-24.0, f'busch_{1 + k % 3}')):
            y = K.fluss_y(x) + d + (k % 3 - 1) * 1.5
            if K.strassen_abstand(x, y) < 4.0 or any(abs(x - lx) < hb for lx, hb in K.KAI_LUECKEN[:3]):
                continue
            W.instanz(typ, (x, y, W.H(x, y) - 0.15), k * 53.0, coll, 0.85 if typ.startswith('baum') else 1.0, f'ufergruen_{k}_{int(-d)}')
            n += 1
    print(f'  Ufergrün Süd: {n}')


def hangwald(W, coll):
    """Wald am Hang hinter der Mitte (zwischen Nordstraße und Flughafen-Plateau) wie in den Referenzbildern."""
    import random
    rnd = random.Random(71)
    n = 0
    y = 512.0
    while y < 720.0:
        x = -780.0
        while x < 780.0:
            tx, ty = x + rnd.uniform(-3.5, 3.5), y + rnd.uniform(-3.5, 3.5)
            x += 8.5
            dichte = 0.55 + 0.4 * W.rauschen(tx / 90.0, ty / 90.0)
            if rnd.random() > dichte:
                continue
            if K.strassen_abstand(tx, ty) < 6.0 or K.im_bezirk(tx, ty, 6.0):
                continue
            typ = rnd.choice(['baum_buche_1', 'baum_buche_2', 'baum_buche_3', 'baum_fichte_2', 'baum_buche_1', 'baum_fichte_2'])
            W.instanz(typ, (tx, ty, W.H(tx, ty) - 0.3), rnd.uniform(0, 360), coll, rnd.uniform(0.8, 1.15))
            n += 1
        y += 8.5
    print(f'  Hangwald: {n}')


# ---------- 3. Ablauf ----------
def baue(W):
    coll = W.sammlung('stadtmitte')
    _boxen(W)
    bauwerke(W, coll)
    alleen(W, coll)
    ufergruen(W, coll)
    hangwald(W, coll)
