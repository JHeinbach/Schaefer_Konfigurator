"""iQdata e-lock (Wireless 7809010, Wired 7809000, Stand-Alone 7809020). Hersteller EMKA, Agent E, Programm 3000.
Quellen: Produktdatenblatt e-lock Stand Alone (Zeichnung mit Lochbild), EMKA 3000-U911-41 (Zeichnung und Ansichten), Rack-Katalog S. 44–46.
Nullpunkt: Mitte Tür = Mitte des Lochbilds, z = 0 Außenseite des Türblechs. Mitte des Griffs liegt 15 höher, Drehachse des Hebels bei y = 50."""
from basis import *
SCHWARZ, WEISSALU, KLAR = 'kunststoff:#242527', 'pulver:#D9DBDD', 'klar:#EAF6F7'
YA, YL, OBEN, UNTEN = 50, 100.4, 135, -105                      # Drehachse, Leuchtring, Enden
# Frontlinie in der Seitenansicht (y, z), aus der Zeichnung abgelesen (± 0,3)
FRONT = [(-112, 20.6), (-100, 21.8), (-70.6, 23.6), (-44, 25.0), (0, 26.0), (30, 25.95), (50, 25.6), (72, 25.0), (92, 24.1), (112, 22.3), (130.7, 19.9), (142, 17.9)]
_k = Part.BSplineCurve(); _k.interpolate([V(0, a, b) for a, b in FRONT])
def zf(y, x=0):
    lo, hi = _k.FirstParameter, _k.LastParameter
    for _ in range(50):
        m = (lo + hi) / 2
        if _k.value(m).y < y: lo = m
        else: hi = m
    return _k.value(lo).z - 1.35 * (x / 16) ** 2                # quer 1,35 gewölbt
def front(dz=0, x1=24):
    """Körper unter der gewölbten Front, dz = Versatz nach vorn"""
    ys = np.linspace(-111, 141, 15); xs = np.linspace(-x1, x1, 5); s = Part.BSplineSurface(); s.interpolate([[V(x, y, zf(y, x) + dz) for y in ys] for x in xs])
    return s.toShape().extrude(V(0, 0, -60))
def normale(y): d = 0.5; return V(0, -(zf(y + d) - zf(y - d)) / (2 * d), 1).normalize()

def bauen():
    n = normale(YL); mitte = V(0, YL, zf(YL)); achs = lambda t: mitte + n * t   # Leuchtring steht senkrecht auf der leicht geneigten Front
    # Gehäuse: Haube 40 × 240 mit umlaufender Schräge 4,3 × 3,5, oben gerundet
    haube = platte(stadion(40, UNTEN, OBEN, 12), 30).common(front()); oben = lambda s: [q for q in s.Faces if q.BoundBox.ZMax > 25.9 and q.BoundBox.YLength > 200 and q.normalAt(*q.Surface.parameter(V(0, 20, 26))).z > 0.9][0]
    haube = haube.makeChamfer(3.5, 4.3, oben(haube).Edges); haube = haube.makeFillet(2.2, oben(haube).Edges)
    unterteil = fase(platte(stadion(38.4, UNTEN + 0.8, OBEN - 0.8), 12), 0.5, lambda e, m: m.z > 11.9)
    voll = haube.copy()
    # Mulde um den Leuchtring (Ø 25,6 auf 20,4) und Bohrung für Ring und Taster
    haube = haube.cut(kegel(20.4 - 0.25 * 5.2, 20.4 + 5.2 * 1.25, 1.5, achs(-1.2), n)).cut(rolle(20.6, 14, achs(-13.5), n))
    # Lichtband: klarer Steg über Front und Schräge, seitlich nur noch Trennfuge
    band = lambda h, z0: quader(-30, 30, YL - h, YL + h, z0, 40)
    streifen = voll.common(band(1.1, 17.6)).cut(rolle(20.6, 30, achs(-20), n)).cut(front(-1.8)); haube = haube.cut(band(1.15, 17.6).cut(front(-1.9)))
    fuge = platte(stadion(60, UNTEN - 10, OBEN + 10), 18.5).cut(platte(stadion(39.2, UNTEN + 0.4, OBEN - 0.4), 18.5)); haube = haube.cut(fuge.common(quader(-30, 30, YL - 0.25, YL + 0.25, 12, 18.5)))
    fu = platte(stadion(60, UNTEN - 10, OBEN + 10), 12).cut(platte(stadion(37.4, UNTEN + 1.3, OBEN - 1.3), 12)); unterteil = unterteil.cut(fu.common(quader(-30, 30, YL - 0.25, YL + 0.25, 0, 12))).cut(fu.common(quader(-30, -10, 119, 119.6, 4, 12)))   # seitlich: Klappe des USB-Anschlusses
    # Leuchtring (klar) und Taster mit Ein-Symbol
    ring = dreh([(8.05, -4), (10.2, -4), (10.2, 0.2), (9.6, 1.1), (8.7, 1.25), (8.05, 0.9)], achs(0), n)
    taster = dreh([(0, -4), (7.75, -4), (7.75, 1.3), (7.2, 1.9), (6.2, 1.85), (0, 1.35)], achs(0), n)
    zeichen = dreh([(2.8, 1.0), (3.4, 1.0), (3.4, 1.5), (2.8, 1.46)]).cut(quader(-1.15, 1.15, 0, 5, 0, 5)).fuse(quader(-0.3, 0.3, 0.7, 4.1, 1.0, 1.42)).removeSplitter()
    zeichen.Placement = FreeCAD.Placement(achs(0), FreeCAD.Rotation(Z, n)); nut = dreh([(2.8, 1.0), (3.4, 1.0), (3.4, 3), (2.8, 3)]).cut(quader(-1.15, 1.15, 0, 5, 0, 5)).fuse(quader(-0.3, 0.3, 0.7, 4.1, 1.0, 3)).removeSplitter(); nut.Placement = zeichen.Placement; taster = taster.cut(nut)
    # Hebelmulde und Hebel: Scheibe um die Drehachse, darunter der Hebel; Front bündig mit dem Gehäuse
    def hebelform(b, unten, r, y1): return Part.Wire([linie((-b / 2, unten + r, 0), (-b / 2, YA, 0)), bogen((-b / 2, YA, 0), (0, YA + b / 2, 0), (b / 2, YA, 0)), linie((b / 2, YA, 0), (b / 2, unten + r, 0)), bogen((b / 2, unten + r, 0), (b / 2 - r * (1 - math.sqrt(0.5)), unten + r * (1 - math.sqrt(0.5)), 0), (b / 2 - r, unten, 0)), linie((b / 2 - r, unten, 0), (-b / 2 + r, unten, 0)), bogen((-b / 2 + r, unten, 0), (-b / 2 + r * (1 - math.sqrt(0.5)), unten + r * (1 - math.sqrt(0.5)), 0), (-b / 2, unten + r, 0))])
    haube = haube.cut(schieben(platte(hebelform(27.4, -70.4, 2.2, 0), 30), z=13.5)); hebel = schieben(platte(hebelform(26.7, -70.05, 1.9, 0), 30), z=14).common(front(0.1))
    ob = [q for q in hebel.Faces if q.BoundBox.ZMax > 25.9 and q.BoundBox.YLength > 100 and q.normalAt(*q.Surface.parameter(V(0, 20, 26))).z > 0.9][0]; hebel = hebel.makeFillet(0.7, ob.Edges)
    scheibe = hebel.common(quader(-20, 20, YA + 1.5, 80, 0, 40)); hebel = hebel.cut(quader(-20, 20, YA - 0.2, 80, 0, 40)); steg = quader(-13, 13, YA - 0.4, YA + 1.7, 14, zf(YA) - 2.4)
    # Rückseite im Türausschnitt: Bund um die Schlosswelle, Vierkant mit Schraube, Befestigungsbrücke unten
    bund = rolle(20, 4, (0, YA, -4)); welle = quader(-3.95, 3.95, YA - 3.95, YA + 3.95, -19.9, -4); bruecke = fase(quader(-13.6, 13.6, -62.5, -33, -7.4, -2.1), 2.4, lambda e, m: m.z < -7.3).cut(rolle(8, 3, (0, -47.7, -7.5))); schraube = dreh([(0, 0), (3.4, 0), (3.4, 1.4), (2.2, 2.4), (0, 2.6)], (0, -47.7, -4.7), (0, 0, -1)).cut(quader(-0.5, 0.5, -50, -45, -7.5, -6.2)).cut(quader(-2.3, 2.3, -48.2, -47.2, -7.5, -6.2))
    sockel = quader(-12, 12, -74.5, -30, -2.1, 0).fuse(quader(-12, 12, 28, 74.5, -2.1, 0)).cut(rolle(20.4, 6, (0, YA, -5))).removeSplitter()
    ausgeben('elock', [('Unterteil', SCHWARZ, unterteil), ('Gehäuse', SCHWARZ, haube), ('Lichtband', KLAR, streifen), ('Leuchtring', KLAR, ring), ('Taster', 'kunststoff:#18191A', taster), ('Ein-Symbol', 'kunststoff:#1A1B1C', zeichen), ('Schwenkhebel', WEISSALU, hebel), ('Drehscheibe', WEISSALU, scheibe), ('Hebelsteg', 'kunststoff:#18191A', steg), ('Zentrierung', SCHWARZ, sockel), ('Lagerbund', SCHWARZ, bund), ('Schlosswelle', 'zink', welle), ('Befestigungsbrücke', SCHWARZ, bruecke), ('Schraube', 'zink', schraube)],
        'iQdata e-lock Griff (EMKA Agent E), 240 × 40 × 26 mm')
if __name__ == '__main__': bauen()
