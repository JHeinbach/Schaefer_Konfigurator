"""Verschluss der IS-1 Türen: Stangenschloss, Stangenführung, Schließblech am Rahmen.
Quellen: EMKA-Zeichnungen 1121-U1-C (54 × 27 × 22) und 1121-U71-N (26 × 22 × 22,1); Schließblech aus den Produktfotos eingemessen (Serverrack, helle Ausführung oben).
Alle Teile: z nach innen (vom Türblech bzw. Rahmen weg)."""
from basis import *
def stangenschloss():
    """Nullpunkt: Drehachse am Türblech. x: + = Stange oben, − = Stange unten (von innen gesehen)"""
    k = quader(-13.5, 13.5, -27, 27, 0.7, 22); k = k.cut(platte(Part.Wire([linie((-5, 27.1, 0), (5, 27.1, 0)), bogen((5, 27.1, 0), (0, 21.5, 0), (-5, 27.1, 0))]), 30)).cut(platte(Part.Wire([linie((-5, -27.1, 0), (5, -27.1, 0)), bogen((5, -27.1, 0), (0, -21.5, 0), (-5, -27.1, 0))]), 30))
    for x in (-10.2, 10.2): k = k.cut(quader(x - 1.7, x + 1.7, -30, 30, 3.6, 18.4))                       # Schächte für die Flachstangen 14 × 3
    for x0, x1 in ((-14, -13), (13, 14)): k = k.cut(quader(x0, x1, -10.5, 9.5, 18, 23)).cut(quader(x0, x1, -10.5, 9.5, 0, 3))
    k = k.cut(rolle(24, 9, (0, 0, 14.5))).cut(quader(-7.6, 7.6, 12.3, 24, 17, 23)).cut(quader(-7.6, 7.6, -24, -12.3, 17, 23)); 
    for y in (-19, 19): k = k.fuse(rolle(8.5, 3.2, (0, y, 16.5))).cut(rolle(4.3, 30, (0, y, 0)))
    k = k.cut(rolle(11.6, 30, (0, 0, 0))).cut(rolle(20.8, 7, (0, 0, 0)))                                  # Vierkant 8 dreht frei, davor die Aufnahme für den Lagerbund des Griffs
    for x in (-13.6, 9.9):
        for y in (-25.4, 13.2): k = k.cut(quader(x + 0.9, x + 2.8, y, y + 12.2, 19.2, 23))
    zahn = rolle(23, 5, (0, 0, 14.8))
    for i in range(10): zahn = zahn.cut(gedreht(quader(9.2, 13, -1.35, 1.35, 14, 21), (0, 0, 0), (0, 0, 1), i * 36 + 18))
    zahn = zahn.cut(rolle(13.5, 1.6, (0, 0, 18.4))); zahn = zahn.cut(quader(-4, 4, -4, 4, 10, 30)); welle = quader(-3.95, 3.95, -3.95, 3.95, 1, 20.4)
    scheibe = rolle(13, 1.4, (0, 0, 18.5)); sechs = Part.Face(zug([(5.77 * math.cos(math.radians(60 * i)), 5.77 * math.sin(math.radians(60 * i)), 19.9) for i in range(6)])).extrude(V(0, 0, 4)); sechs = sechs.common(kegel(18, 9.6, 5, (0, 0, 19.9))).cut(quader(-0.6, 0.6, -5, 5, 22.4, 30)).cut(quader(-3, 3, -0.5, 0.5, 22.7, 30))  # versenkt in der Zahnscheibe, bleibt vor dem Pfosten
    sk = dreh([(0, 0), (3.9, 0), (3.9, 1.1), (2.6, 2.2), (0, 2.5)]).cut(quader(-0.45, 0.45, -2.4, 2.4, 1.4, 4)).cut(quader(-2.4, 2.4, -0.45, 0.45, 1.4, 4)); schr = Part.makeCompound([schieben(sk, 0, y, 19.7) for y in (-19, 19)])
    ausgeben('stangenschloss', [('Schlossgehäuse', 'guss', k), ('Zahnscheibe', 'guss', zahn), ('Welle', 'zink', welle), ('Sechskantschraube', 'zink', scheibe.fuse(sechs).removeSplitter()), ('Befestigungsschrauben', 'zink', schr)], 'Stangenschloss für Flachstangen 14 × 3 (EMKA 1121)')
def fuehrung():
    """Nullpunkt: Schraubenachse am Türblech; Stange 14 × 3 bei x = 11, z = 4 bis 18"""
    k = quader(-8, 14, -13, 13, 0, 22.1); k = rund(k, 2, lambda e, m: abs(m.y) < 0.1 and abs(m.z - 11) < 0.2 or abs(m.z - 11.05) < 0.2 and abs(abs(m.y) - 13) < 0.1); k = k.cut(quader(9.3, 12.7, -20, 20, 3.4, 18.6))
    tasche = rolle(16, 12, (0, 0, 13.2)).fuse(quader(-20, 0, -8, 8, 13.2, 25)); k = k.cut(tasche).cut(quader(-9, 4, -7.6, 7.6, -1, 5.5)).cut(rolle(6.6, 30, (0, 0, -1))); k = k.cut(quader(-9, 20, -14, 14, 10.95, 11.15).cut(quader(-7.75, 13.75, -12.75, 12.75, 10, 12)))
    nuss = Part.Face(zug([(5.77 * math.cos(math.radians(60 * i + 30)), 5.77 * math.sin(math.radians(60 * i + 30)), 13.2) for i in range(6)])).extrude(V(0, 0, 5)).common(kegel(16, 9.6, 7, (0, 0, 13.2))).cut(rolle(5, 20, (0, 0, 10))); stift = rolle(6, 14.6, (0, 0, 0))
    ausgeben('fuehrung', [('Stangenführung', 'kunststoff:#2C2D2E', k), ('Mutter M6', 'zink', nuss), ('Schweißbolzen M6', 'zink', stift)], 'Stangenführung für Flachstange 14 × 3 (EMKA 1121-U71)', tol=0.12, winkel=0.55)
def schliessblech():
    """Nullpunkt: Schraubenachse auf der Lochfläche des Rahmens; x = 18,4 vor der Außenkante, 9 nach innen (bis zur Dichtkante des Rahmens); 40 hoch, 11 tief. Die Nocke der Schließstange liegt in der Nut hinter dem Außensteg"""
    a, i = -18.4, 9.0
    grund = quader(a, i, -20, 20, 0, 3.5)
    aussen = Part.Face(runden2d([(a, -20), (a + 11, -20), (a + 11, -7), (a + 11, 7), (a + 11, 20), (a, 20), (a + 3.2, 10), (a + 3.2, -10)], [0.6, 0.6, 0, 0, 0.6, 0.6, 3, 3])).extrude(V(0, 0, 11))
    aussen = aussen.cut(quader(a + 1.7, a + 11.1, -21, 21, 6.2, 20))
    auge = rolle(13, 8.5).cut(kegel(5.4, 11, 2.9, (0, 0, 5.8))).cut(rolle(5.4, 12, (0, 0, -1))); bloecke = [quader(a + 11, a + 20.5, s0, s1, 0, 6.4) for s0, s1 in ((-19.4, -8), (8, 19.4))]; haken = [quader(i - 3.7, i, s0, s1, 0, 9.4) for s0, s1 in ((-20, -7.6), (7.6, 20))]
    k = grund.cut(rolle(5.4, 6, (0, 0, -1)))
    for q in [aussen, auge] + bloecke + haken: k = k.fuse(q)
    k = k.cut(rolle(5.4, 12, (0, 0, -1))).removeSplitter(); k = runden(k, (0.5, 0.35), [e for e in k.Edges if mitte(e).z > 9.3 and e.Length > 5])
    s = dreh([(0, 3.4), (2.7, 3.4), (2.7, 5.8), (5.2, 8.4), (0, 8.4)]).cut(Part.Face(zug([(1.9 * math.cos(math.radians(60 * j)), 1.9 * math.sin(math.radians(60 * j)), 6.4) for j in range(6)])).extrude(V(0, 0, 4)))
    ausgeben('schliessblech', [('Schließblech', 'kunststoff:#2C2D2E', k), ('Senkschraube', 'schwarz', s)], 'Schließblech am Rahmen, 40 × 27 × 11 mm (aus Produktfotos)', tol=0.12, winkel=0.55)
if __name__ == '__main__': stangenschloss(); fuehrung(); schliessblech()
