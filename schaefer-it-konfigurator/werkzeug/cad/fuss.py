"""Nivellierfuß M12 (Ø 60, Rack-Katalog S. 28) und Lenkrolle mit Doppelrad (506790300, Rack-Katalog S. 28).
Formen nach den Katalogfotos: Teller mit Kegel und drei eingeprägten Sternen, Mutter SW 19, Gewindespindel; Doppelrad Ø 75 mit Gabel, vorn mit Feststeller.
Nullpunkt: Mitte auf dem Boden; hier z = oben (im Konfigurator u = z, v = x)."""
from basis import *
def gewinde(d, p, z0, z1):
    """Außengewinde als Rillen (ohne Steigung): Spitzen Ø d, Teilung p"""
    k = d / 2 - 0.6134 * p; l = [(0, z0), (k, z0), (d / 2 - 0.15, z0 + 0.8)]; z = z0 + 0.8
    while z + p < z1 - 1.2: l += [(d / 2, z + 0.12 * p), (k, z + 0.5 * p - 0.05 * p), (k, z + 0.5 * p + 0.05 * p), (d / 2, z + 0.88 * p)]; z += p
    return dreh(l + [(d / 2, z + 0.1), (d / 2, z1 - 1.1), (k - 0.3, z1), (0, z1)])
def sechskant(sw, h, z, innen=0):
    r = sw / math.sqrt(3); k = Part.Face(zug([(r * math.cos(math.radians(60 * i)), r * math.sin(math.radians(60 * i)), z) for i in range(6)])).extrude(V(0, 0, h)); k = k.common(dreh([(0, z), (sw / 2 * 0.97, z), (r + 0.1, z + (r + 0.1 - sw / 2 * 0.97) * 0.58), (r + 0.1, z + h - (r + 0.1 - sw / 2 * 0.97) * 0.58), (sw / 2 * 0.97, z + h), (0, z + h)])); return k.cut(rolle(innen, h + 2, (0, 0, z - 1))) if innen else k
def fuss():
    teller = dreh([(0, 1), (29.2, 1), (30, 1.6), (30, 2.8), (29.4, 3.3), (15.5, 3.5), (13.2, 4.1), (9.4, 7.3), (8.6, 7.8), (0, 7.8)])
    stern = None
    for i in range(3): q = quader(-2.6, 2.6, -0.45, 0.45, 2.75, 5); q = gedreht(q, (0, 0, 0), (0, 0, 1), i * 60); stern = q if stern is None else stern.fuse(q)
    for i in range(3): teller = teller.cut(gedreht(schieben(stern, 22, 0, 0), (0, 0, 0), (0, 0, 1), 120 * i + 90))
    kappe = dreh([(0, 0), (29.6, 0), (30.4, 0.5), (30.4, 1.9), (30, 1.9), (30, 1.6), (29.2, 1), (0, 1)])
    ausgeben('fuss', [('Nivellierfuß Teller', 'zink', teller, {'winkel': 0.42, 'tol': 0.12}), ('Nivellierfuß Mutter', 'zink', sechskant(19, 7.5, 7.8, 12.1)), ('Nivellierfuß Spindel M12', 'zink', gewinde(12, 1.75, 7.8, 48), {'winkel': 0.8, 'tol': 0.2}), ('Schutzkappe', 'matt', kappe, {'winkel': 0.5, 'tol': 0.15})], 'Nivellierfuß M12, Ø 60 mm')
def lenkrolle():
    """Bauhöhe 100 bis zur Unterkante des Rahmens; Drehachse des Rads bei y = −20 (hinter der Lenkachse)"""
    yr, zr = -20, 37.5; rad = dreh([(9, 0), (24, 0), (25, 1.2), (31, 1.2), (33.6, 2.2), (36.4, 5), (37.5, 9), (37.5, 11), (36.4, 15), (33.6, 17.8), (31, 18.8), (25, 18.8), (24, 20), (9, 20)], n=(1, 0, 0)); nabe = dreh([(0, 1.6), (5, 1.6), (5.6, 0.4), (23, 0.4), (23.6, 1), (23.6, 19.2), (23, 19.6), (0, 19.6)], n=(1, 0, 0))
    raeder = Part.makeCompound([schieben(rad, x, yr, zr) for x in (6.5, -26.5)]); naben = Part.makeCompound([schieben(nabe, x, yr, zr) for x in (6.5, -26.5)])
    schild = Part.Face(runden2d([(yr - 11, zr - 9), (yr + 9, zr - 11), (24, 60), (26, 84), (-24, 84), (-30, 62)], [7, 7, 9, 6, 6, 14])); schild = schild.extrude(V(0, 0, 9)); m = FreeCAD.Matrix(0, 0, 1, -4.5, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1); gabel = schild.transformGeometry(m)
    haube = seite([(-27, 78), ('s', [(-14, 84.5), (6, 86), (25, 80)]), (27, 66), (24, 66), ('s', [(22, 77), (5, 83), (-13, 81.5)]), (-25.5, 75.5)], -25, 25); achse = rolle(8, 57, (-28.5, yr, zr), (1, 0, 0)); kopf = Part.makeCompound([dreh([(0, 0), (6, 0), (5, 2.4), (0, 3)], (x, yr, zr), (s, 0, 0)) for x, s in ((26.8, 1), (-26.8, -1))])
    kranz = dreh([(0, 84), (22, 84), (23.5, 85.5), (23.5, 91), (21, 93.5), (12, 95), (12, 100), (0, 100)])
    teile = [('Räder', 'gummi:#2A2E3A', raeder), ('Radnaben', 'grau', naben), ('Gabel', 'zink', gabel.fuse(haube).fuse(kranz).removeSplitter()), ('Radachse', 'zink', achse), ('Achsköpfe', 'zink', kopf)]
    ausgeben('lenkrolle', teile, 'Lenkrolle mit Doppelrad Ø 75, Bauhöhe 100 mm', tol=0.12, winkel=0.4, aus={'Räder': ['Radnaben'], 'Radnaben': ['Radachse'], 'Gabel': ['Radachse'], 'Achsköpfe': ['Radachse']})
    pedal = Part.Face(runden2d([(18, 52), (48, 40), (50, 43.5), (24, 57)], [1, 1, 1, 1])).extrude(V(0, 0, 26)); m = FreeCAD.Matrix(0, 0, 1, -13, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1); pedal = pedal.transformGeometry(m).cut(quader(-7, 7, 34, 44, 30, 60))
    ausgeben('feststeller', [('Feststeller', 'zink', pedal)], 'Feststeller der Lenkrolle')
if __name__ == '__main__': fuss(); lenkrolle()
