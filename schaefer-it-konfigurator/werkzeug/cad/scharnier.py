"""Scharnier der IS-1 Türen (Zinkdruckguss schwarz): Türlappen mit zwei Rollen, Rahmenteil mit Mittelrolle, Stift und helle Anlaufscheiben.
Aus den Produktfotos eingemessen: Lappen 60 × 30,5, davon Platte 18 und Nut 5,8 (Colocationrack in RAL 9005 und Serverrack, ± 1), Rollen Ø 14, Achse 0,75 neben der Türkante und 7 vor der Türfläche, Rollenteilung 17 / 26 / 17 mit Scheiben 1,2.
Nullpunkt: Mitte der Achse; Band rechts (Lappen nach −x). Für Band links um z drehen (oben und unten gleich)."""
from basis import *
SW, AX, AZ, D, PLATTE = 'pulver:#212224', 0.75, 7, 14, 18
def bauen():
    r = D / 2; h = 30
    # Türlappen: erhabene Platte 18 breit und 5,2 dick mit gerundeten Kanten, dann die Nut (am Grund ein Steg von 1,8 auf der Türfläche), dann die Rolle
    kante = -(30.5 + AX); platte_ = quader(kante, kante + PLATTE, -h, h, -AZ, -AZ + 5.2); platte_ = rund(platte_, 1.4, lambda e, m: m.z > -AZ + 5)
    steg = quader(kante + PLATTE - 3, -2, -h, h, -AZ, -AZ + 1.8)
    lappen = platte_.fuse(steg).fuse(rolle(D, 2 * h, (0, -h, 0), (0, 1, 0))).cut(quader(-7.7, 9, -13, 13, -AZ + 1.85, 20)).cut(quader(-4.9, 9, -13, 13, -20, 20)).removeSplitter() # der Steg läuft hinter der Mittelrolle durch
    lappen = lappen.cut(rolle(6.1, 70, (0, -35, 0), (0, 1, 0)))
    scheiben = Part.makeCompound([rolle(12.6, 1.2, (0, y, 0), (0, 1, 0)).cut(rolle(6.1, 3, (0, y - 1, 0), (0, 1, 0))) for y in (-13, 11.8)]); stift = fase(rolle(6, 2 * h - 0.6, (0, -h + 0.3, 0), (0, 1, 0)), 0.5, lambda e, m: abs(abs(m.y) - h) < 1)
    # Rahmenteil: Mittelrolle, Arm um die Türkante, Platte auf der Lochfläche des Rahmens (20 hinter der Außenfläche, Tür 6 davor)
    tief = AZ + 6 + 20; # Seitenansicht des Arms in x/z
    p = Part.Wire([linie((2.2, 0, -5), (2.2, 0, -tief + 3.6)), linie((2.2, 0, -tief + 3.6), (-22.4, 0, -tief + 3.6)), linie((-22.4, 0, -tief + 3.6), (-22.4, 0, -tief)), linie((-22.4, 0, -tief), (6.9, 0, -tief)), linie((6.9, 0, -tief), (6.9, 0, 0)), linie((6.9, 0, 0), (2.2, 0, -5))]); k = Part.Face(p).extrude(V(0, 23.4, 0)); k.translate(V(0, -11.7, 0))
    fuss = quader(-31, 6.9, -24.5, 24.5, -tief, -tief + 3.6); fuss = runden(fuss, (1.2, 0.8), [e for e in fuss.Edges if abs(mitte(e).z + tief - 1.8) < 0.1]); rahmen = rolle(D, 23.4, (0, -11.7, 0), (0, 1, 0)).fuse(k).fuse(fuss).removeSplitter(); rahmen = rahmen.cut(rolle(6.1, 70, (0, -35, 0), (0, 1, 0))).cut(kegel(5.4, 11, 2.8, (-22, 0, -tief + 0.8))).cut(rolle(5.4, 5, (-22, 0, -tief - 1)))
    schraube = dreh([(0, 0), (2.7, 0), (2.7, 0.8), (5.2, 3.3), (0, 3.3)], (-22, 0, -tief)).cut(rolle(3.4, 3, (-22, 0, -tief + 1.6)))
    # Innen an der Tür: Hutmutter des Lappens, auf den Fotos als schwarzer Knopf zu sehen
    mutter = schieben(dreh([(0, 0), (4.6, 0), (4.6, 3.6), (3.4, 5.2), (0, 5.7)], n=(0, 0, -1)), -12.75, 0, -AZ - 1.5)
    ausgeben('scharnier', [('Scharnier Türlappen', SW, lappen), ('Anlaufscheiben', 'edelstahl', scheiben), ('Scharnierstift', 'edelstahl', stift), ('Hutmutter', 'kunststoff:#232425', mutter)], 'Scharnier, Türteil (aus Produktfotos)')
    ausgeben('scharnier-rahmen', [('Scharnier Rahmenteil', SW, rahmen), ('Senkschraube', 'schwarz', schraube)], 'Scharnier, Rahmenteil (aus Produktfotos)')
if __name__ == '__main__': bauen()
