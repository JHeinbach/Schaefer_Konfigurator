"""Kleinteile der IS-1: Eckverbinder des Rahmens (Guss) mit Haken und Sechskantbolzen, Dachschraube, Einbauwinkel der 19-Zoll-Ebene, Schnellverschluss der Seitenwand.
Quellen: Rack-Katalog S. 14, 26 und 29 (Fotos), Produktfotos Serverrack und Netzwerkrack (Ecken eingemessen)."""
from basis import *
def eckverbinder():
    """Nullpunkt: äußere Rahmenecke; x, y nach innen (Breite, Tiefe), z = ins Rahmeninnere (von der Ober- bzw. Unterkante weg)"""
    s, p, e = 20.4, 43.1, 31.25
    k = quader(s, p, s, p, 15.2, p); k = rund(k, 2.2, lambda q, m: abs(m.x - s) < 0.01 and abs(m.y - s) < 0.01 and q.Length > 5); bund = rolle(20, 4.75, (e, e, 10.45)).cut(rolle(10.4, 60, (e, e, 0)))
    for t in (False, True):   # Haken für die Verkleidung: 20 lang, 10,5 hoch, 5 vor der Lochfläche, oben als Kralle hochgezogen
        h = quader(27.5, 47.5, s - 5.4, s + 1, 22.6, 26).fuse(quader(27.5, 31, s - 5.4, s - 3.2, 15.4, 26)).fuse(quader(27.5, 47.5, s - 1, s + 1.2, 15.4, 26)); h = h.cut(quader(43.3, 48, 19.9, 23, 14, 27)).removeSplitter(); h = runden(h, (0.8, 0.5), [q for q in h.Edges if abs(mitte(q).y - s + 5.4) < 0.01 and q.Length > 2])
        if t: h = h.transformGeometry(FreeCAD.Matrix(0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)); h = Part.Solid(h.Shells[0]); h = h if h.Volume > 0 else h.reversed()
        k = k.fuse(h)
    k = k.cut(rolle(10.4, 60, (e, e, 0))).removeSplitter()
    ausgeben('eckverbinder', [('Eckverbinder', 'lack', k), ('Eckverbinder Bund', 'lack', bund)], 'Eckverbinder des IS-1 Rahmens', tol=0.12, winkel=0.55)
def sechskante():
    def six(sw, z0, z1, d):
        r = sw / math.sqrt(3); q = Part.Face(zug([(r * math.cos(math.radians(60 * i + 30)), r * math.sin(math.radians(60 * i + 30)), z0) for i in range(6)])).extrude(V(0, 0, z1 - z0)); w = r - sw / 2 * 0.98
        return q.common(dreh([(0, z0), (sw / 2 * 0.98, z0), (r + 0.1, z0 + w * 0.58), (r + 0.1, z1 - w * 0.58), (sw / 2 * 0.98, z1), (0, z1)])).cut(rolle(d, z1 - z0 + 2, (0, 0, z0 - 1)))
    ausgeben('bolzen-unten', [('Sechskantbolzen M12', 'zink', six(22, 0, 15.2, 10.4))], 'Sechskantbolzen M12 unten am Rahmen (nimmt den Fuß auf), z = nach oben ab Rahmenunterkante')
    ausgeben('bolzen-oben', [('Sechskantbolzen M12', 'zink', six(19, -2.9, 10.4, 10.4))], 'Sechskantbolzen M12 oben am Rahmen, z = nach unten ab Rahmenoberkante')
    kopf = dreh([(0, 0), (8, 0), (8, 3.4), (7.2, 5), (5, 5.9), (0, 6)]); kopf = kopf.cut(Part.Face(zug([(3.46 * math.cos(math.radians(60 * i)), 3.46 * math.sin(math.radians(60 * i)), 2.6) for i in range(6)])).extrude(V(0, 0, 5)))
    ausgeben('dachschraube', [('Dachschraube M12', 'schwarz', kopf)], 'Dachschraube, Ø 16, 6 über dem Dach')
def einbauwinkel():
    """L-Winkel aus 2 mm Blech, 61 hoch, 40 tief, Fuß 14 (Netzwerkrack-Foto): verbindet den Lochwinkel mit Querträger oder Rahmen.
    Nullpunkt: Unterkante vorn am Lochwinkel; x = vom Lochwinkel weg, y = Tiefe (0 vorn bis 40), z = oben"""
    k = Part.Face(runden2d([(0, 0), (14, 0), (14, 2), (2, 2), (2, 61), (0, 61)], [2.6, 0, 0, 0.6, 0, 0])).extrude(V(0, 0, 40)); k = k.transformGeometry(FreeCAD.Matrix(1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1)); k = Part.Solid(k.Shells[0]); k = k if k.Volume > 0 else k.reversed()
    k = rund(k, 3, lambda q, m: abs(m.z - 61) < 0.01 and q.Length < 3 or abs(m.x - 14) < 0.01 and q.Length < 3)
    kopf = lambda n: dreh([(0, 0), (4.4, 0), (4.4, 1.2), (3, 2.4), (0, 2.7)], n=n); seitlich = kopf((1, 0, 0)).cut(quader(1.4, 4, -2.6, 2.6, -0.45, 0.45)).cut(quader(1.4, 4, -0.45, 0.45, -2.6, 2.6)); unten = kopf((0, 0, 1)).cut(quader(-2.6, 2.6, -0.45, 0.45, 1.4, 4)).cut(quader(-0.45, 0.45, -2.6, 2.6, 1.4, 4))
    ausgeben('einbauwinkel', [('Einbauwinkel', 'zink', k), ('Linsenschrauben', 'zink', Part.makeCompound([schieben(seitlich, 2, 22, z) for z in (30, 53)] + [schieben(unten, 8.6, y, 2) for y in (10, 30)]))], 'Einbauwinkel der 19-Zoll-Ebene, 61 × 40', tol=0.12, winkel=0.55)
def schnellverschluss():
    """Nullpunkt: Außenfläche der Seitenwand, z nach außen"""
    kopf = dreh([(0, 0), (3.9, 0), (3.7, 0.5), (2.9, 0.85), (0, 0.95)]).cut(quader(-0.55, 0.55, -2.7, 2.7, 0.3, 2)); bolzen = dreh([(0, -21), (1.9, -21), (2.5, -20.2), (2.5, 0), (0, 0)])
    ausgeben('schnellverschluss', [('Schnellverschluss', 'lack', kopf), ('Bolzen', 'zink', bolzen)], 'Schnellverschluss der Seitenwand', tol=0.12, winkel=0.6)
if __name__ == '__main__': eckverbinder(); sechskante(); einbauwinkel(); schnellverschluss()
