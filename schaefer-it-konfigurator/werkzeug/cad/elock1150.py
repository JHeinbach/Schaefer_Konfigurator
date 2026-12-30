"""iQdata e-lock 1150 Basic (7809040 / 7809030): EMKA Programm 1150 mit Elektromagnet, 170 × 36 × 18.
Quellen: Produktdatenblatt iQdata e-lock 1150 (Zeichnung), Rack-Katalog S. 46. Nullpunkt: Mitte Tür, Drehachse bei y = 50; Griff von y = −90 bis 80."""
from basis import *
S1, S2 = 'kunststoff:#242527', 'kunststoff:#313234'
def bauen():
    rand = platte(rechteck(-18, -90, 18, 80, 1.2), 3); pyr = loft([rechteck(-18, -90, 18, 80, 1.2, 3), rechteck(-13.2, -84, 13.2, 68, 8.5, 15)], True); mulde = rand.fuse(pyr).removeSplitter()
    mulde = mulde.cut(platte(stadion(23.4, -87, 63.6, 6), 20)).cut(quader(-12.3, 12.3, -75, 75, -1, 2)); boden = quader(-12.3, 12.3, -74.9, 74.9, -2, 2)
    hebel = platte(stadion(19.4, -86.5, 61.4, 7), 10); hebel = hebel.common(seite([(-90, 17.0), (40, 17.0), (62, 15.6), (62, 0), (-90, 0)], -20, 20)); hebel = runden(hebel, (0.9, 0.6), [e for e in hebel.Edges if mitte(e).z > 14])
    # Zylinderabdeckung mit grünem Leuchtfeld
    ab = platte(stadion(21.6, -87.6, -10.3, 14.2), 5.1); ab = runden(ab, (1.0, 0.7), [e for e in ab.Edges if e.BoundBox.ZMin > 19.2]); fenster = platte(rechteck(-3.8, -25.8, 3.8, -12.2, 2.6, 15), 5.2); ab = ab.cut(platte(rechteck(-4.0, -26, 4.0, -12, 2.7, 16), 5)); fenster = runden(fenster, (0.8, 0.5), [e for e in fenster.Edges if e.BoundBox.ZMin > 20.1]); hebel = hebel.cut(ab.fuse(fenster))
    block = quader(-12.2, 12.2, -78, -20.5, -22, -2); block = rund(block, 1, lambda e, m: m.z < -21.9); kopf = dreh([(0, 0), (3.4, 0), (3.4, 1.2), (2.2, 2.2), (0, 2.5)], n=(0, 0, -1)).cut(quader(-0.45, 0.45, -2.2, 2.2, -4, -1.5)).cut(quader(-2.2, 2.2, -0.45, 0.45, -4, -1.5)); schrauben = Part.makeCompound([schieben(kopf, 0, y, -22) for y in (-28, -71)])
    bund = dreh([(0, 0), (10, 0), (10, 2.6), (8.5, 3.2), (8.5, 5), (0, 5)], (0, 50, -2), (0, 0, -1)); welle = quader(-3.95, 3.95, 46.05, 53.95, -19.9, -7)
    ausgeben('elock1150', [('Griffkorpus', S1, mulde), ('Muldenboden', S1, boden), ('Schwenkhebel', S2, hebel), ('Zylinderabdeckung', S2, ab), ('Leuchtfeld', 'led:#3FA65A', fenster), ('Magnetgehäuse', S1, block), ('Schrauben', 'zink', schrauben), ('Lagerbund', S1, bund), ('Schlosswelle', 'zink', welle)], 'iQdata e-lock 1150 (EMKA 1150), 170 × 36 × 18 mm', aus={'Zylinderabdeckung': ['Leuchtfeld']})
if __name__ == '__main__': bauen()
