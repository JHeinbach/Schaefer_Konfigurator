"""Standard-Schwenkgriff der IS-1 mit Profilhalbzylinder: EMKA Programm 1325 (1325-U2-01), 179 × 35 × 23, Abdeckung 5 aufgesetzt.
Quellen: EMKA-Zeichnung und Ansichten 1325-U1-01 / U2-01; auf den SCHÄFER-Fotos an Umriss, Höhe und Abdeckung mit Dreieck wiedererkannt.
Nullpunkt: Mitte Tür = Mitte des Lochbilds 25 × 150, z = 0 Außenseite des Türblechs. Drehachse bei y = 50."""
from basis import *
MULDE, HEBEL = 'kunststoff:#242527', 'kunststoff:#313234'
OBEN, UNTEN, YA = 87.3, -91.6, 50
# Rand der Mulde in der Seitenansicht (y, z), aus der Zeichnung abgelesen (± 0,3)
RAND = [(-96, 5.2), (-91.4, 6.6), (-89, 8.1), (-81.5, 10.3), (-76.2, 13.6), (-70, 17.4), (-62, 19.0), (-46, 19.25), (-29.6, 19.1), (0, 18.2), (32, 16.4), (63.3, 14.2), (78.9, 12.3), (92, 10.6)]
# Oberseite des Hebels
HEB = [(-95, 23.1), (-71.4, 23.0), (-29, 22.9), (0, 22.1), (35, 20.2), (60.6, 17.9), (75, 16.4)]
def unter(l, x=30): return seite([('s', l), (l[-1][0], -40), (l[0][0], -40)], -x, x)
def oben(s, z, l): return [q for q in s.Faces if q.BoundBox.YLength > l and q.BoundBox.ZMax > z and q.normalAt(*q.Surface.parameter(V(0, 0, 20))).z > 0.8][0]
def bauen():
    mulde = loft([stadion(35, UNTEN, OBEN, 0), stadion(31.6, UNTEN + 0.8, 73.8, 24)], True).common(unter(RAND))
    mulde = mulde.makeChamfer(4.0, 2.4, oben(mulde, 19, 150).Edges); mulde = runden(mulde, (0.8, 0.5, 0.3), oben(mulde, 19, 140).Edges)
    mulde = mulde.cut(platte(stadion(28.2, -79.5, 64.4, 5.5), 30)).cut(quader(-12.5, 12.5, -75, 75, -1, 3.2))
    boden = quader(-12.4, 12.4, -74.8, 74.8, -2, 3.2)
    # Hebel: Umriss 26,3 breit, oben rund, unten flacher Bogen, Fingerkante schräg angeschnitten
    r = 13.15; um = Part.Wire([linie((-r, -72.5, 0), (-r, 49.55, 0)), bogen((-r, 49.55, 0), (0, 49.55 + r, 0), (r, 49.55, 0)), linie((r, 49.55, 0), (r, -72.5, 0)), bogen((r, -72.5, 0), (0, -80.9, 0), (-r, -72.5, 0))])
    hebel = schieben(platte(um, 30), z=8).common(unter(HEB)); hebel = hebel.makeChamfer(3.0, 2.7, oben(hebel, 22, 100).Edges); print('   Hebel Fase', hebel.isValid())
    hebel = runden(hebel, (0.7, 0.5, 0.35), oben(hebel, 22, 90).Edges); hebel = hebel.cut(seite([(-71.4, 23.4), (-81.6, 13.4), (-110, 13.4), (-110, 60), (-71.4, 60)], -30, 30))
    # Abdeckung über dem Profilhalbzylinder: Schieber um den Hebel, oben gewölbte Griffkante, unten Zunge mit rundem Ende
    vorn = Part.Wire([linie((-10.4, -61.3, 0), (-10.4, -28.6, 0)), linie((-10.4, -28.6, 0), (10.4, -28.6, 0)), linie((10.4, -28.6, 0), (10.4, -61.3, 0)), bogen((10.4, -61.3, 0), (0, -71.7, 0), (-10.4, -61.3, 0))])
    zunge = schieben(platte(vorn, 5.0), z=20.4); mantel = quader(-13.75, 13.75, -61.5, -28.6, 15.2, 25.4)
    mantel = mantel.makeChamfer(4.6, 3.3, [e for e in mantel.Edges if abs(e.valueAt((e.FirstParameter + e.LastParameter) / 2).y + 45) < 1 and e.valueAt(e.FirstParameter).z > 25])
    deckel = mantel.fuse(zunge).removeSplitter(); lippe = Part.Face(Part.Wire([linie((-13.75, 0, 20.6), (13.75, 0, 20.6)), bogen((13.75, 0, 20.6), (0, 0, 28), (-13.75, 0, 20.6))])).extrude(V(0, 2.4, 0)); lippe.translate(V(0, -31, 0)); lippe = lippe.common(quader(-13.75, 13.75, -40, 0, 0, 40))
    deckel = deckel.fuse(lippe).removeSplitter()
    deckel = runden(deckel, (0.6, 0.4, 0.25), [e for e in deckel.Edges if mitte(e).z > 25.2 and mitte(e).y < -31.2])
    deckel = deckel.cut(hebel.common(quader(-30, 30, -90, 0, 0, 22.95)))
    # Zeichen: flache runde Mulde Ø 13,7 mit erhabenem Dreieck
    kalotte = Part.makeSphere(60, V(0, -50.1, 25.4 - 0.42 + 60)); deckel = deckel.cut(kalotte); dreieck = schieben(platte(runden2d([(-3.8, -54.4), (3.8, -54.4), (0, -46)], 0.5), 0.75), z=24.7); innen = schieben(platte(runden2d([(-2.55, -53.6), (2.55, -53.6), (0, -48.0)], 0.3), 1), z=24.6); dreieck = dreieck.cut(innen)
    # Rückseite: Lagerbund, Vierkantwelle, Baustein für den Profilhalbzylinder mit zwei Schrauben
    bund = dreh([(0, 0), (10.5, 0), (10.5, 2.4), (8.5, 3.2), (8.5, 5.5), (0, 5.5)], (0, YA, -2), (0, 0, -1)); welle = quader(-3.95, 3.95, YA - 3.95, YA + 3.95, -19.9, -7.5).cut(rolle(5, 12, (0, YA, -22.5)))   # endet vor der Scheibe der Schlossschraube
    block = quader(-12.3, 12.3, -77.8, -21.6, -20.5, -2).cut(quader(-13, -8.6, -80, -20, -21, -13.5)).cut(quader(8.6, 13, -80, -20, -21, -13.5)); block = block.fuse(quader(-13.8, 13.8, -80.2, -19.2, -3.9, -1.6)).removeSplitter(); block = rund(block, 0.6, lambda e, m: m.z < -20.4)
    for y in (-28, -71.4): block = block.cut(rolle(8, 2, (0, y, -20.6)))
    kopf = dreh([(0, 0), (3.6, 0), (3.6, 1.2), (2.4, 2.3), (0, 2.6)], n=(0, 0, -1)); kreuz = quader(-0.45, 0.45, -2.2, 2.2, -4, -1.6).fuse(quader(-2.2, 2.2, -0.45, 0.45, -4, -1.6)); kopf = kopf.cut(kreuz); schrauben = Part.makeCompound([schieben(kopf, 0, y, -18.7) for y in (-28, -71.4)])
    ausgeben('griff', [('Griffmulde', MULDE, mulde), ('Muldenboden', MULDE, boden), ('Schwenkhebel', HEBEL, hebel), ('Zylinderabdeckung', HEBEL, deckel), ('Pfeil', HEBEL, dreieck), ('Lagerbund', MULDE, bund), ('Schlosswelle', 'zink', welle), ('Schließbaustein', MULDE, block), ('Schrauben', 'zink', schrauben)], 'Schwenkgriff IS-1 (EMKA 1325), 179 × 35 × 23 mm', aus={'Griffmulde': ['Schwenkhebel']})
if __name__ == '__main__': bauen()
