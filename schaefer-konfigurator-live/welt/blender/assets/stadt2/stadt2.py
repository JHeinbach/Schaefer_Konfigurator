# Inhalt: Geometrie, gemeinsame Materialien und Luftbilder der 14 Stadtbausteine.
"""Erzeugt stadt2.blend und vorschau/*.png mit Blender 4.5 LTS."""

import argparse
import math
import os
import sys
import uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent
OX, OY, OZ = 0, 1, 2
SOLL = {
    "mfh_1": (30, 14, 5), "mfh_2": (36, 14, 6), "mfh_3": (24, 16, 4),
    "mfh_4": (42, 14, 6), "mfh_5": (20, 14, 3), "reihenhaus_zeile": (40, 12, 2),
    "supermarkt": (60, 35, 1), "tankstelle": (30, 20, 1), "kirche": (30, 18, 1),
    "hotel": (30, 20, 8), "kita": (25, 18, 1), "feuerwehr": (40, 25, 2),
    "rathaus": (40, 25, 3), "bahnhof": (60, 15, 2),
}
REIHEN = (
    ("mfh_1", "mfh_2", "mfh_3", "mfh_4", "mfh_5"),
    ("reihenhaus_zeile", "hotel", "kita", "rathaus"),
    ("kirche", "feuerwehr", "tankstelle"),
    ("supermarkt", "bahnhof"),
)


def raster(anzahl, abstand, mitte=0):
    return [mitte + (i - (anzahl - 1) / 2) * abstand for i in range(anzahl)]


class Flaechen:
    """Ein gemeinsames Netz aus Flächen mit UV-Koordinaten und Materialschlüsseln."""

    def __init__(self):
        self.punkte = []
        self.polygone = []
        self.material = []
        self.uv = []

    def form(self, punkte, flaechen, material, uv=None):
        start = len(self.punkte)
        self.punkte.extend(punkte)
        for flaeche in flaechen:
            self.polygone.append(tuple(start + i for i in flaeche))
            self.material.append(material)
            self.uv.append(uv)

    def kasten(self, material, ort, masse):
        x, y, z = ort
        a, b, c = (wert / 2 for wert in masse)
        punkte = [(x + i * a, y + j * b, z + k * c)
                  for k in (-1, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        self.form(punkte, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4),
                           (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], material)

    def stapel(self, material, ringe):
        """Extrudierte oder verjüngte Ringe, im Grundriss gegen den Uhrzeigersinn."""
        n = len(ringe[0])
        flaechen = [tuple(reversed(range(n))), tuple(range((len(ringe)-1)*n, len(ringe)*n))]
        for ebene in range(len(ringe)-1):
            for i in range(n):
                j = (i+1) % n
                flaechen.append((ebene*n+i, ebene*n+j, (ebene+1)*n+j, (ebene+1)*n+i))
        self.form([p for ring in ringe for p in ring], flaechen, material)

    def zylinder(self, material, x, y, unten, oben, r, r_oben=None, n=12, winkel=0):
        r_oben = r if r_oben is None else r_oben
        self.stapel(material, [
            [(x + radius*math.cos(winkel+math.tau*i/n),
              y + radius*math.sin(winkel+math.tau*i/n), z) for i in range(n)]
            for z, radius in [(unten, r), (oben, r_oben)]
        ])

    def profil_x(self, material, x, breite, profil):
        """Profilpunkte (Y, Z), gegen den Uhrzeigersinn, entlang X extrudiert."""
        n = len(profil)
        punkte = [(seite, y, z) for seite in (x-breite/2, x+breite/2) for y, z in profil]
        flaechen = [tuple(reversed(range(n))), tuple(range(n, n*2))]
        flaechen.extend((i, (i+1) % n, (i+1) % n+n, i+n) for i in range(n))
        self.form(punkte, flaechen, material)

    def feld(self, material, achse, seite, waagerecht, wand, z, breite, hoehe):
        wand += seite*.014
        uv = [(0, 0), (1, 0), (1, 1), (0, 1)]
        if material in ("kirchenfenster", "kirchentuer"):
            uv = [(0, 0), (1, 0)]
            for schritt in range(8, -1, -1):
                u = schritt/8
                uv.append((u, 1-.34*abs(2*u-1)**.78))
        if (achse == OX and seite > 0) or (achse == OY and seite < 0):
            uv.reverse()
        ecken = [(waagerecht+(u-.5)*breite, z+(v-.5)*hoehe) for u, v in uv]
        punkte = [(u, wand, h) if achse == OX else (wand, u, h) for u, h in ecken]
        self.form(punkte, [tuple(range(len(punkte)))], material, uv)

    def markierung(self, material, x, y, z, breite, tiefe):
        punkte = [(x+i*breite/2, y+j*tiefe/2, z)
                  for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        self.form(punkte, [(0, 1, 2, 3)], material)

    def dreiecke(self):
        return sum(len(polygon)-2 for polygon in self.polygone)


class Bau:
    def __init__(self, name):
        self.name = name
        self.breite, self.tiefe, self.geschosse = SOLL[name]
        self.koerper = Flaechen()
        self.dekor = Flaechen()
        self.fassade = Flaechen()
        self.schilder = []

    def platz(self, material="sockel", hoehe=.14):
        self.koerper.kasten(material, (0, 0, hoehe/2), (self.breite, self.tiefe, hoehe))

    def schild(self, text, x, y, z, groesse, material):
        self.schilder.append((text, (x, y-.022, z), groesse, material))

    def grenzen(self):
        punkte = self.koerper.punkte + self.dekor.punkte + self.fassade.punkte
        return [(min(p[achse] for p in punkte), max(p[achse] for p in punkte))
                for achse in (OX, OY, OZ)]


def fensterreihe(bau, xs, ys, breite, tiefe, z, fenster_b, fenster_h, *,
                 x=0, y=0, material="fenster", hinten=True):
    for xx in xs:
        bau.fassade.feld(material, OX, -1, x+xx, y-tiefe/2, z, fenster_b, fenster_h)
        if hinten:
            bau.fassade.feld(material, OX, 1, x+xx, y+tiefe/2, z, fenster_b, fenster_h)
    for yy in ys:
        for seite in (-1, 1):
            bau.fassade.feld(material, OY, seite, y+yy, x+seite*breite/2, z, fenster_b, fenster_h)


def eingang(bau, x, y, breite=1.7, vordach=True):
    bau.fassade.feld("glas_tuer", OX, -1, x, y, 1.32, breite, 2.38)
    if vordach:
        bau.koerper.kasten("rahmen", (x, y-.42, 2.74), (breite+.65, .91, .13))


def satteldach(bau, x, y, breite, tiefe, traufe, anstieg, wand, dach="schiefer"):
    bau.koerper.profil_x(wand, x, breite, [
        (y-tiefe/2, traufe), (y+tiefe/2, traufe), (y, traufe+anstieg)
    ])
    neigung = anstieg/(tiefe/2)
    a, b, c = (y-tiefe/2-.24, traufe-.24*neigung), (y, traufe+anstieg), (
        y+tiefe/2+.24, traufe-.24*neigung
    )
    bau.koerper.profil_x(dach, x, breite+.42, [
        a, b, c, (c[0], c[1]+.16), (b[0], b[1]+.16), (a[0], a[1]+.16)
    ])
    for s in (-1, 1):
        bau.dekor.kasten("zink", (x, y+s*(tiefe/2+.25), a[1]+.018), (breite+.43, .115, .13))


def rechteck(x, y, breite, tiefe, z):
    return [(x+i*breite/2, y+j*tiefe/2, z)
            for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]


def walmdach(bau, x, y, breite, tiefe, traufe, anstieg, material="schiefer"):
    bau.koerper.stapel(material, [
        rechteck(x, y, breite+.4, tiefe+.4, traufe-.08),
        rechteck(x, y, breite+.4, tiefe+.4, traufe+.10),
        rechteck(x, y, max(breite-tiefe*.80, .24), .18, traufe+anstieg),
    ])
    bau.dekor.kasten("zink", (x, y, traufe+anstieg+.03),
                    (max(breite-tiefe*.80, .24)+.07, .24, .10))


def flachdach(bau, x, y, breite, tiefe, z, rand="zink", dach="bitumen"):
    k = bau.koerper.kasten
    k(dach, (x, y, z+.06), (breite+.17, tiefe+.17, .18))
    for s in (-1, 1):
        k(rand, (x, y+s*tiefe/2, z+.23), (breite+.25, .23, .34))
        k(rand, (x+s*breite/2, y, z+.23), (.23, tiefe-.20, .34))


def aufbau(bau, x, y, z, breite=1.5, tiefe=1):
    bau.koerper.kasten("zink", (x, y, z+.29), (breite, tiefe, .58))
    bau.dekor.kasten("rahmen", (x, y, z+.57), (breite+.12, tiefe+.12, .10))


def balkon(bau, x, y, z, breite, tiefe, seite=-1, material="bruestung"):
    k = bau.koerper.kasten
    vorderkante = y+seite*tiefe
    k("beton", (x, y+seite*tiefe/2, z), (breite, tiefe+.10, .20))
    k(material, (x, vorderkante, z+.55), (breite, .11, .89))
    k("rahmen", (x, vorderkante, z+1.02), (breite+.035, .125, .085))
    for s in (-1, 1):
        k(material, (x+s*(breite/2-.055), y+seite*tiefe/2, z+.55), (.11, tiefe, .89))


def gaube(bau, x, y, z, breite, material):
    bau.koerper.kasten(material, (x, y+.48, z), (breite, 1.58, 1.38))
    bau.koerper.kasten("zink", (x, y+.48, z+.72), (breite+.22, 1.72, .12))
    bau.fassade.feld("fenster", OX, -1, x, y-.31, z+.06, breite*.66, .89)


def wohnen_1(bau):
    k = bau.koerper.kasten
    bau.platz()
    b, t, h = 28.8, 11.9, 14.45
    k("putz", (0, 0, (.14+h)/2), (b, t, h-.14))
    k("kalk", (0, 0, .41), (b+.12, t+.10, .56))
    for x in (-8.55, 8.55):
        k("sand", (x, -t/2-.045, 7.45), (4.85, .16, 13.76))
    for etage in range(5):
        z = 1.7 + 2.8*etage
        fensterreihe(bau, (-12.0, -5.9, -3.5, 3.5, 5.9, 12.0),
                     (-3.55, 0, 3.55), b, t, z, 1.56, 1.68, hinten=False)
        for x in (-9.1, 9.1):
            bau.fassade.feld("glas_tuer", OX, -1, x, -t/2-.13, z, 1.60, 1.83)
        for x in raster(8, 3.3):
            bau.fassade.feld("fenster", OX, 1, x, t/2, z, 1.54, 1.66)
        if etage:
            bau.fassade.feld("fenster", OX, -1, 0, -t/2, z, 1.75, 1.98)
        if 1 <= etage <= 3:
            for x in (-8.55, 8.55):
                balkon(bau, x, -t/2, .31+2.8*etage, 3.9, .92)
    eingang(bau, 0, -t/2, 2.05)
    satteldach(bau, 0, 0, b, t, h, 3.05, "putz")
    for x in (-7.6, 7.6):
        gaube(bau, x, -3.67, h+1.23, 3.25, "putz")
    aufbau(bau, 10.4, 1.2, h+2.32, .84, .72)


def wohnen_2(bau):
    k = bau.koerper.kasten
    bau.platz("beton")
    b, t, h = 34.65, 10.55, 17.62
    y = .67
    k("grau", (0, y, (.14+h)/2), (b, t, h-.14))
    k("kalk", (0, y, .47), (b+.1, t+.12, .66))
    front = y-t/2
    k("petrol", (0, front-.36, 8.8), (3.5, .77, 17.31))
    for x in (-b/2+.30, b/2-.30):
        k("putz", (x, y-.43, 8.9), (.62, t+.82, 17.48))
    xs = [x for mitte in (-9.25, 9.25) for x in raster(5, 2.84, mitte)]
    for etage in range(6):
        z = 1.69+etage*2.85
        fensterreihe(bau, xs, (-3, .25, 3.5), b, t, z, 1.83, 1.74, y=y, material="fenster_kuehl")
        if etage:
            bau.fassade.feld("fenster_kuehl", OX, -1, 0, front-.745, z, 2.35, 2.03)
            for x in (-9.25, 9.25):
                balkon(bau, x, front, .39+etage*2.85, 14.4, 1.65)
                for px in raster(4, 3.6, x):
                    bau.dekor.kasten("alu", (px, front-1.72, .98+etage*2.85), (.07, .11, .94))
    eingang(bau, 0, front-.745, 2.08, False)
    flachdach(bau, 0, y, b, t, h, "putz")
    aufbau(bau, -2.6, 1.4, h+.13, 4, 2.1)
    aufbau(bau, 4.1, 2.1, h+.13, 2.1, 1.3)


def wohnen_3(bau):
    k = bau.koerper.kasten
    bau.platz("kalk")
    b, t, h = 23, 14.6, 11.62
    k("klinker", (0, 0, (.14+h)/2), (b, t, h-.14))
    k("sand", (0, 0, .41), (b+.17, t+.15, .54))
    for z in (3.09, 8.67, 11.53):
        k("ziegel_band", (0, 0, z), (b+.12, t+.12, .20))
    for etage in range(4):
        z = 1.65+etage*2.81
        xs = (-9.1, -6.06, -3.02, 0, 3.02, 6.06, 9.1) if etage else (
            -9.1, -6.06, -3.02, 3.02, 6.06, 9.1)
        fensterreihe(bau, xs, raster(4, 2.86), b, t, z, 1.44, 1.78, material="fenster_warm")
        for x in xs:
            k("sand", (x, -t/2-.065, z-.91), (1.63, .20, .13))
            if etage < 3:
                k("ziegel_band", (x, -t/2-.045, z+.99), (1.63, .12, .15))
    eingang(bau, 0, -t/2, 1.95, False)
    k("rahmen", (0, -7.6, 2.74), (2.6, .65, .13))
    flachdach(bau, 0, 0, b, t, h, "ziegel_band")
    aufbau(bau, -4, 1.4, h+.18, 2.34, 1.4)
    aufbau(bau, 3, -1.2, h+.18, 1.2, 1.1)


def wohnen_4(bau):
    k = bau.koerper.kasten
    bau.platz("beton")
    b, t, h = 40.5, 11.88, 18.02
    k("grau", (0, 0, (.14+h)/2), (b, t, h-.14))
    for x in (-13.25, 0, 13.25):
        for s in (-1, 1):
            k("holzlattung", (x, s*(t/2+.049), 10.6), (3.05, .135, 14.65))
    for z in (3.16, 9.15, 15.08, 17.94):
        k("putz", (0, 0, z), (b+.3, t+.35, .19))
    for etage in range(6):
        z = 1.7+etage*2.95
        fensterreihe(bau, (-18, -16.1, -10.65, -8.3, -5.82, -3.05,
                          3.05, 5.82, 8.3, 10.65, 16.1, 18),
                     (-3.50, 0, 3.50), b, t, z, 1.53, 1.80, material="fenster_kuehl")
        for x in (-13.25, 0, 13.25):
            if etage:
                bau.fassade.feld("fenster_warm", OX, -1, x, -t/2-.117, z, 1.63, 1.96)
                bau.fassade.feld("fenster_warm", OX, 1, x, t/2+.117, z, 1.63, 1.96)
        if 1 <= etage <= 4:
            for x in (-7.04, 7.04):
                balkon(bau, x, -t/2, .40+etage*2.95, 4.7, .98, material="petrol")
    eingang(bau, 0, -t/2, 2.2)
    flachdach(bau, 0, 0, b, t, h, "putz")
    for x in (-12.3, 10.3):
        aufbau(bau, x, 2.23, h+.14, 4.2, 2.1)


def wohnen_5(bau):
    k = bau.koerper.kasten
    bau.platz("sockel")
    b, t, h = 19.15, 11.72, 8.64
    k("sand", (0, 0, (.14+h)/2), (b, t, h-.14))
    k("kalk", (0, 0, .53), (b+.16, t+.12, .77))
    k("putz", (0, 0, h-.19), (b+.19, t+.19, .25))
    for etage in range(3):
        z = 1.67+2.73*etage
        xs = (-7.5, -4.55, -1.79, 1.79, 4.55, 7.5)
        fensterreihe(bau, xs, (-3.17, 0, 3.17), b, t, z, 1.26, 1.57, material="fenster_warm")
        for x in (-7.5, -4.55, 4.55, 7.5):
            for s in (-1, 1):
                k("salbei", (x+s*.78, -t/2-.03, z), (.25, .12, 1.55))
        if etage:
            balkon(bau, 0, -t/2, .38+etage*2.73, 5.7, .94, material="salbei")
    eingang(bau, 0, -t/2, 1.63)
    walmdach(bau, 0, 0, b, t, h, 2.67, "schiefer_warm")
    aufbau(bau, 2.15, .67, 10.66, .72, .60)


def reihenhaus(bau):
    k = bau.koerper.kasten
    bau.platz("beton")
    y, t = -1.55, 7.62
    for i, (x, wand) in enumerate(zip(raster(5, 7.91), ("putz", "sand", "grau", "putz", "sand"))):
        b, h = 7.88, 5.61+(i % 2)*.25
        k(wand, (x, y, (.14+h)/2), (b, t, h-.14))
        k("rasen", (x, 4.14, .20), (7.71, 3.59, .14))
        k("kalk", (x, 2.87, .295), (3.46, 1.25, .12))
        k("hecke", (x+3.63, 4.19, .60), (.42, 2.94, .72))
        k("hecke", (x, 5.66, .61), (7.66, .38, .74))
        for j in range(2):
            fensterreihe(bau, (-2.14, 1.76), (-1.88, 1.88) if i in (0, 4) else (),
                         b, t, 1.65+2.57*j, 1.58, 1.61, x=x, y=y, material="fenster_warm")
        eingang(bau, x-.20, y-t/2, 1.16, False)
        satteldach(bau, x, y, b-.56, t, h, 2.85, wand,
                   "schiefer_warm" if i in (1, 4) else "schiefer")
        # Brandschutzstreifen an den fünf Haustrennwänden.
        bau.dekor.kasten("zink", (x, y, h+2.96), (7.94, .23, .13))
        if i in (0, 2, 4):
            gaube(bau, x+.65, y-2.18, h+1.16, 1.83, wand)


def baum(bau, x, y, h, krone="laub"):
    d = bau.dekor
    d.zylinder("holz", x, y, .16, h*.75, .105, .074, n=6)
    d.zylinder(krone, x, y, h*.43, h*.77, h*.22, h*.29, n=8, winkel=math.pi/8)
    d.zylinder(krone, x, y, h*.77, h, h*.29, h*.065, n=8, winkel=math.pi/8)


def auto(bau, x, y, farbe):
    k = bau.dekor.kasten
    k(farbe, (x, y, .69), (1.77, 4.20, .73))
    k("karosserieglas", (x, y+.18, 1.16), (1.52, 2.23, .47))
    k(farbe, (x, y+.33, 1.36), (1.32, 1.76, .14))
    for s in (-1, 1):
        for dy in (-1.37, 1.37):
            k("bitumen", (x+s*.83, y+dy, .38), (.24, .62, .47))
        k("putz", (x+s*.61, y-2.10, .75), (.30, .035, .14))


def markt(bau):
    k = bau.koerper.kasten
    d = bau.dekor
    bau.platz("asphalt", .12)
    k("beton", (0, -.14, .20), (59.2, 3.18, .15))
    b, t, y, h = 56.5, 15.22, 9.35, 6.32
    k("grau", (0, y, (.12+h)/2), (b, t, h-.12))
    k("grau", (0, 1.58, 4.45), (35, .40, 2.94))
    k("rahmen", (-6.6, .365, 4.08), (36.5, 2.86, .36))
    k("petrol", (-6.6, -.99, 4.19), (36.5, .16, .48))
    bau.schild("MARKT", -6.6, -1.07, 4.18, .63, "putz")
    for x in raster(9, 3.79, -6.6):
        bau.fassade.feld("glas_laden", OX, -1, x, y-t/2, 1.93, 3.66, 3.26)
    for x in (-22.8, -15.0, -7.2, .60, 8.4):
        k("zink", (x, -.61, 2.1), (.15, .17, 3.86))
    for x in (19.1, 24.1):
        bau.fassade.feld("rolltor", OX, -1, x, y-t/2, 1.79, 3.85, 2.99)
    for x in raster(18, 2.75):
        d.markierung("markierung", x, -12.35, .126, .10, 5.13)
        d.markierung("markierung", x, -3.76, .126, .10, 3.74)
    d.markierung("markierung", 0, -14.9, .126, 46.78, .12)
    d.markierung("markierung", 0, -5.64, .126, 46.78, .11)
    for x, yy, farbe in [(-15.2, -12.42, "putz"), (-1.5, -12.42, "petrol"),
                          (9.6, -12.42, "ziegel_band"), (20.6, -12.42, "grau")]:
        auto(bau, x, yy, farbe)
    for x in (-26.3, 26.3):
        k("rasen", (x, -11.34, .23), (2.52, 7.34, .24))
        baum(bau, x, -11.0, 3.8)
    flachdach(bau, 0, y, b, t, h, "zink")
    for x in (-20, -7, 6, 19):
        aufbau(bau, x, 10.2, h+.16, 4.15, 2.24)


def tankstelle(bau):
    k = bau.koerper.kasten
    bau.platz("asphalt", .12)
    k("beton", (-1.1, -2.15, .19), (24.86, 10.6, .12))
    k("putz", (-1.45, -2.85, 5.15), (24.20, 9.35, .35))
    flachdach(bau, -1.45, -2.85, 24, 9.15, 5.34, "blau", "grau")
    for x in (-9.4, -1.45, 6.5):
        k("sockel", (x, -2.72, .30), (1.48, 5.02, .13))
        for y in (-4.48, -.97):
            k("putz", (x, y, 2.73), (.32, .35, 4.86))
        k("putz", (x, -2.87, 1.16), (.78, .63, 1.61))
        k("blau", (x, -2.87, 1.91), (.84, .68, .21))
        bau.fassade.feld("fenster_kuehl", OX, -1, x, -3.185, 1.55, .47, .29)
    k("putz", (4.8, 6.62, 1.98), (17.9, 6.22, 3.68))
    for x in raster(6, 2.77, 4.8):
        bau.fassade.feld("glas_laden", OX, -1, x, 3.51, 1.65, 2.63, 2.60)
    flachdach(bau, 4.8, 6.62, 17.9, 6.22, 3.82, "zink")
    k("rahmen", (-12.42, 5.68, 2.55), (1.13, .27, 4.89))
    k("blau", (-12.42, 5.68, 4.89), (1.21, .31, .42))
    for z in (3.33, 3.66, 3.99):
        bau.fassade.feld("preise", OX, -1, -12.42, 5.545, z, .82, .19)
    bau.schild("TANKSTELLE", -1.45, -7.53, 5.59, .64, "putz")
    auto(bau, 4.73, -3.85, "grau")


def uhr(bau, x, y, z, r):
    d = bau.dekor
    for radius, farbe, offset in ((r, "rahmen", .019), (r*.91, "uhr", .027)):
        punkte = [(x+radius*math.cos(math.tau*i/24), y-offset, z+radius*math.sin(math.tau*i/24))
                  for i in range(24)]
        d.form(punkte, [tuple(range(24))], farbe)
    for i in range(12):
        winkel = math.tau*i/12
        d.kasten("rahmen", (x+r*.71*math.sin(winkel), y-.043, z+r*.71*math.cos(winkel)),
                 (r*.077, .014, r*.075))
    for winkel, laenge in [(-.74, .53), (1.22, .72)]:
        vx, vz = math.sin(winkel)*r*laenge, math.cos(winkel)*r*laenge
        dx, dz = .047*vz, -.047*vx
        d.form([(x+dx, y-.053, z+dz), (x-dx, y-.053, z-dz),
                (x+vx-dx, y-.053, z+vz-dz), (x+vx+dx, y-.053, z+vz+dz)],
               [(0, 1, 2, 3)], "rahmen")


def kirche(bau):
    k = bau.koerper.kasten
    d = bau.dekor
    bau.platz("rasen")
    k("kalk", (-4.6, -6.57, .22), (16.26, 4.38, .16))
    k("putz", (2.44, 1.01, 4.64), (20.34, 10.54, 9.0))
    k("kalk", (2.44, 1.01, .57), (20.52, 10.70, .84))
    satteldach(bau, 2.44, 1.01, 20.34, 10.54, 9.14, 4.42, "putz")
    for x in (-4.45, -.95, 2.55, 6.05, 9.55):
        for side in (-1, 1):
            y = 1.01+side*5.27
            bau.fassade.feld("kirchenfenster", OX, side, x, y, 5.42, 1.56, 4.39)
            k("kalk", (x+1.24, y+side*.09, 2.91), (.49, .46, 5.52))
    k("putz", (12.54, 1.01, 4.12), (3.18, 7.65, 7.96))
    walmdach(bau, 12.5, 1.01, 3.16, 7.65, 8.12, 2.12)
    tx, ty, tw, td = -10.13, -1.04, 5.62, 6.28
    k("putz", (tx, ty, 12.15), (tw, td, 24.02))
    k("kalk", (tx, ty, .64), (tw+.26, td+.26, 1.0))
    k("schiefer", (tx, ty, 20.2), (tw+.20, td+.20, 7.94))
    k("kalk", (tx, ty, 16.20), (tw+.34, td+.34, .22))
    k("zink", (tx, ty, 24.23), (tw+.39, td+.39, .27))
    front = ty-(td+.20)/2
    uhr(bau, tx, front, 18.41, 1.04)
    for x in (tx-1.07, tx+1.07):
        bau.fassade.feld("schallladen", OX, -1, x, front, 22.16, 1.11, 2.10)
    for s in (-1, 1):
        bau.fassade.feld("schallladen", OY, s, ty, tx+s*(tw+.20)/2, 22.16, 1.29, 2.10)
    bau.fassade.feld("kirchenfenster", OX, -1, tx, ty-td/2, 7.02, 1.13, 2.85)
    bau.fassade.feld("kirchentuer", OX, -1, tx, ty-td/2, 1.80, 1.92, 3.29)
    for i in range(3):
        k("kalk", (tx, -4.44-.18*i, .39-.063*i), (2.45+.13*i, .83, .17))
    a, b = 3.06, 3.37
    abfasung = .65
    achteck = [(a, b*abfasung), (a*abfasung, b), (-a*abfasung, b), (-a, b*abfasung),
                (-a, -b*abfasung), (-a*abfasung, -b), (a*abfasung, -b), (a, -b*abfasung)]
    fuss = [(tx+x, ty+y, 24.30) for x, y in achteck]
    ringe = [fuss]
    for z, radius in ((27.20, 1.97), (36.75, .39), (38.82, .10)):
        ringe.append([(tx+radius*math.cos(math.pi/8+math.tau*i/8),
                       ty+radius*math.sin(math.pi/8+math.tau*i/8), z) for i in range(8)])
    bau.koerper.stapel("schiefer", ringe)
    d.kasten("bronze", (tx, ty, 39.31), (.108, .10, 1.38))
    d.kasten("bronze", (tx, ty, 39.61), (.73, .105, .095))


def hotel(bau):
    k = bau.koerper.kasten
    bau.platz("kalk")
    b, t, y, h = 27.9, 16.05, .82, 25.59
    k("sand", (0, y, (.14+h)/2), (b, t, h-.14))
    k("rahmen", (0, y, 1.76), (b+.17, t+.18, 3.26))
    k("grau", (0, y, 3.54), (b+.31, t+.28, .35))
    front = y-t/2
    k("petrol", (0, front-.055, 14.55), (4.98, .16, 21.32))
    for e in range(1, 8):
        z = 2.21+e*3.06
        fensterreihe(bau, (-11.52, -8.57, -5.61, -2.95, 2.95, 5.61, 8.57, 11.52),
                     raster(4, 3.4), b, t, z, 1.58, 1.99, y=y, material="fenster_kuehl")
        bau.fassade.feld("glas_laden", OX, -1, 0, front-.136, z, 3.60, 2.06)
    for x in (-12.84, -10.02, -7.08, -4.28, 4.28, 7.08, 10.02, 12.84):
        k("bronze", (x, front-.10, 14.38), (.13, .25, 21.27))
    for x in raster(6, 4.45):
        bau.fassade.feld("glas_laden", OX, -1, x, front-.09, 1.72, 4.25, 2.76)
    k("zink", (0, -8.45, 3.03), (12.3, 2.71, .17))
    k("petrol", (0, -9.71, 3.16), (12.33, .18, .44))
    bau.schild("HOTEL", 0, -9.813, 3.16, .61, "putz")
    flachdach(bau, 0, y, b, t, h, "grau")
    k("putz", (-3.3, 1.81, 26.2), (7.36, 4.97, 1.18))
    flachdach(bau, -3.3, 1.81, 7.36, 4.97, 26.79)
    aufbau(bau, 6.95, 1.65, h+.17, 4.42, 1.72)
    for x in (-11.75, 11.75):
        k("rasen", (x, -8.45, .30), (2.46, 1.82, .29))
        baum(bau, x, -8.40, 3.0)


def kita(bau):
    k = bau.koerper.kasten
    bau.platz("rasen")
    k("kalk", (-2, -7.46, .21), (20.72, 2.66, .14))
    k("putz", (-5.48, -1.03, 1.80), (12.76, 10.34, 3.32))
    satteldach(bau, -5.48, -1.03, 12.76, 10.34, 3.46, 2.23, "putz", "schiefer_warm")
    k("holzlattung", (6.45, -.11, 1.72), (11.39, 8.13, 3.16))
    flachdach(bau, 6.45, -.11, 11.39, 8.13, 3.30, "petrol", "rasen")
    for x in (-10.0, -7.26, -4.52, -1.78):
        bau.fassade.feld("fenster_warm", OX, -1, x, -6.2, 1.76, 1.86, 1.92)
    for x in (4.98, 7.69, 10.40):
        for s in (-1, 1):
            bau.fassade.feld("glas_laden", OX, s, x, -.11+s*4.065, 1.67, 2.36, 2.42)
    eingang(bau, 2.35, -4.175, 1.8, False)
    k("petrol", (2.35, -5.28, 2.86), (3.40, 2.43, .31))
    for x in (.80, 3.90):
        k("salbei", (x, -6.30, 1.44), (.14, .16, 2.68))
    bau.schild("KITA", 2.35, -6.51, 2.86, .42, "putz")
    k("spielbelag", (6.87, 6.09, .21), (8.46, 3.66, .13))
    k("sand", (6.5, 6.1, .34), (2.55, 1.71, .24))
    for x in (9.03, 10.70):
        k("holz", (x, 6.01, 1.13), (.119, .14, 1.85))
    k("salbei", (9.86, 6.01, 2.04), (1.88, .15, .13))
    baum(bau, -7.74, 6.33, 3.38)
    baum(bau, 11.08, 7.83, 3.05)


def feuerwehr(bau):
    k = bau.koerper.kasten
    bau.platz("asphalt", .12)
    k("beton", (0, -6.36, .20), (38.62, 11.4, .146))
    b, t, x, y = 28, 15.53, 5.4, 3.71
    k("grau", (x, y, 3.35), (b, t, 6.44))
    k("ziegel_band", (x, y-t/2-.055, 5.81), (b, .18, .77))
    for xx in raster(4, 6.15, x):
        k("rahmen", (xx, y-t/2-.025, 2.37), (4.84, .22, 4.44))
        bau.fassade.feld("rotes_tor", OX, -1, xx, y-t/2-.135, 2.37, 4.58, 4.18)
        bau.dekor.markierung("markierung", xx, -8.92, .28, .095, 3.87)
    bau.schild("FEUERWEHR", 5.4, y-t/2-.16, 5.78, .81, "putz")
    flachdach(bau, x, y, b, t, 6.55, "zink")
    k("putz", (-13.87, 3.71, 4.10), (10.68, 15.53, 7.94))
    for z in (1.95, 5.44):
        fensterreihe(bau, (-3.2, .0, 3.2), (-4.8, -1.6, 1.6, 4.8), 10.68, 15.53,
                     z, 1.51, 1.45, x=-13.87, y=3.71, material="fenster_kuehl")
    k("rahmen", (-13.87, -4.15, 2.73), (2.36, .76, .21))
    flachdach(bau, -13.87, 3.71, 10.68, 15.53, 8.07, "petrol")
    aufbau(bau, -14.5, 6.72, 8.2, 2.83, 2.35)


def rathaus(bau):
    k = bau.koerper.kasten
    bau.platz("kalk")
    b, t, y, h = 36.66, 15.42, 2.61, 10.77
    k("sand", (0, y, (.14+h)/2), (b, t, h-.14))
    k("kalk", (0, y, .63), (b+.21, t+.20, .98))
    for z in (3.42, 6.89, 10.55):
        k("putz", (0, y, z), (b+.33, t+.32, .22))
    for etage in range(3):
        z = 1.9+etage*3.38
        xs = (-15.67, -12.51, -9.35, -6.19, 6.19, 9.35, 12.51, 15.67)
        fensterreihe(bau, xs, raster(4, 3.24), b, t, z, 1.59, 1.98, y=y, material="fenster_warm")
        for x in xs:
            k("kalk", (x, y-t/2-.074, z+1.031), (1.89, .24, .135))
    walmdach(bau, 0, y, b, t, h, 3.46, "schiefer_warm")
    k("putz", (0, -4.41, 5.96), (9.06, 4.88, 11.28))
    for x in (-3.25, 3.25):
        k("kalk", (x, -6.9, 4.94), (.59, .26, 8.81))
    k("kalk", (0, -6.94, 9.38), (9.29, .33, .35))
    k("kalk", (0, -6.97, .62), (8.82, .58, .47))
    for i in range(4):
        k("beton", (0, -7.35-.27*i, .55-.095*i), (7.8+.21*i, 1.02, .16))
    bau.fassade.feld("kirchentuer", OX, -1, 0, -6.85, 2.08, 2.73, 3.17)
    for x in (-2.05, 2.05):
        bau.fassade.feld("fenster_warm", OX, -1, x, -6.85, 6.45, 1.54, 2.31)
    uhr(bau, 0, -6.85, 10.30, .73)
    bau.schild("RATHAUS", 0, -7.105, 9.39, .57, "rahmen")
    walmdach(bau, 0, -4.41, 9.06, 4.88, 11.62, 3.41, "schiefer")
    for x in (-14.66, 14.66):
        k("rasen", (x, -9.1, .29), (7.0, 4.8, .27))
        k("hecke", (x, -11.08, .60), (6.85, .49, .53))
        baum(bau, x, -9.0, 3.58)


def bahnhof(bau):
    k = bau.koerper.kasten
    bau.platz("beton")
    k("kalk", (0, 5.79, .245), (60, 3.23, .21))
    for y in (6.98, 7.17):
        bau.dekor.markierung("bahn_gelb", 0, y, .354, 59.78, .055)
    b, t, x, y, h = 22.8, 7.61, -13.85, -2.05, 5.69
    k("sand", (x, y, (.14+h)/2), (b, t, h-.14))
    k("klinker", (x, y, .59), (b+.12, t+.11, .90))
    satteldach(bau, x, y, b, t, h, 2.45, "sand")
    for e in range(2):
        fensterreihe(bau, (-8.63, -5.18, -1.73, 1.73, 5.18, 8.63), (-1.76, 1.76), b, t,
                     1.61+2.64*e, 1.42, 1.64, x=x, y=y, material="fenster_warm")
    bau.fassade.feld("glas_tuer", OX, -1, x, y-t/2, 1.42, 1.82, 2.56)
    k("petrol", (x, -5.91, 3.04), (7.5, .13, .52))
    bau.schild("BAHNHOF", x, -5.984, 3.04, .57, "putz")
    k("putz", (15.92, -.71, 1.98), (21.84, 4.78, 3.68))
    flachdach(bau, 15.92, -.71, 21.84, 4.78, 3.82, "zink")
    for xx in raster(7, 2.92, 15.92):
        bau.fassade.feld("glas_laden", OX, -1, xx, -3.1, 1.72, 2.49, 2.56)
    for xx in raster(8, 6.50, 1.8):
        k("petrol", (xx, 4.64, 2.25), (.17, .20, 3.97))
    bau.koerper.profil_x("zink", 1.84, 53.83, [
        (2.53, 4.16), (6.60, 4.51), (6.60, 4.69), (2.53, 4.34),
    ])
    k("petrol", (1.84, 6.63, 4.59), (53.86, .17, .20))
    for xx in (-9.4, 1.8, 13.0, 23.5):
        k("holz", (xx, 4.91, .76), (2.12, .44, .12))
        for s in (-1, 1):
            k("rahmen", (xx+s*.82, 4.91, .56), (.11, .37, .34))


BAUPLAENE = (
    wohnen_1, wohnen_2, wohnen_3, wohnen_4, wohnen_5, reihenhaus, markt, tankstelle, kirche,
    hotel, kita, feuerwehr, rathaus, bahnhof,
)


def baue_modelle():
    modelle = {}
    for name, bauplan in zip(SOLL, BAUPLAENE, strict=True):
        bau = Bau(name)
        bauplan(bau)
        modelle[name] = bau
    return modelle


# Die Palette wird einmal aufgebaut. Dieselben Material-Datenblöcke werden
# für alle Sammlungen verwendet, auch für sämtliche texturierten Fenster.
PALETTE = {
    "putz": ("E9E6DC", .76), "sand": ("D4C0A3", .76), "grau": ("CED0CB", .75),
    "kalk": ("BDB5A2", .81), "beton": ("A9AFAC", .83), "sockel": ("8A908D", .80),
    "salbei": ("768C77", .48), "holz": ("A17751", .64), "bronze": ("847057", .39, 1),
    "ziegel_band": ("88463A", .73), "petrol": ("46656A", .46), "blau": ("009FE3", .42),
    "zink": ("818C90", .37, 1), "alu": ("BEC6C6", .34, 1),
    "rahmen": ("393F40", .45), "bitumen": ("52595A", .88), "asphalt": ("555C5D", .87),
    "karosserieglas": ("40616B", .25, .05, .13), "bruestung": ("92ADB1", .31, .04, .24),
    "rasen": ("798261", .89), "hecke": ("495D40", .87), "laub": ("657957", .85),
    "uhr": ("EDE0BB", .50), "markierung": ("EBE8DA", .77), "bahn_gelb": ("E1BD55", .71),
    "preise": ("9CC5BE", .42), "spielbelag": ("AF735A", .77),
}
STEIN = {
    "schiefer": ("303B45", "495663", "263039", .44, .24, .010),
    "schiefer_warm": ("3D4046", "57575C", "303239", .44, .24, .010),
    "klinker": ("A45740", "813D32", "B28D76", .29, .103, .008),
}
FENSTER = {
    "fenster": ("3B5054", "7A949B", "303A3C"),
    "fenster_kuehl": ("30434D", "7E9DAA", "343E43"),
    "fenster_warm": ("3F4A46", "88988C", "453F39"),
    "glas_tuer": ("30464B", "7E9699", "303A3C"),
    "glas_laden": ("466469", "A1B5B6", "364247"),
    "kirchenfenster": ("3A4542", "839182", "827965"),
    "kirchentuer": ("493A30", "7D624A", "554C40"),
    "schallladen": ("292E31", "40474A", "31383B"),
}


def farbe(hexcode):
    werte = [int(hexcode[i:i+2], 16)/255 for i in range(0, 6, 2)]
    return tuple(v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in werte) + (1,)


def material(bpy, name, hexcode, roughness, metall=0, transmission=0):
    mat = bpy.data.materials.new("stadt2_" + name)
    mat.diffuse_color = farbe(hexcode)
    mat.use_nodes = True
    baum = mat.node_tree
    bsdf = baum.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = mat.diffuse_color
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metall
    bsdf.inputs["Transmission Weight"].default_value = transmission
    return mat, baum, bsdf


def rechen(baum, op, *eingaben):
    node = baum.nodes.new("ShaderNodeMath")
    node.operation = op
    for index, wert in enumerate(eingaben):
        if isinstance(wert, (int, float)):
            node.inputs[index].default_value = wert
        else:
            baum.links.new(wert, node.inputs[index])
    return node.outputs[0]


def getrennte_uv(baum):
    uv = baum.nodes.new("ShaderNodeTexCoord").outputs["UV"]
    node = baum.nodes.new("ShaderNodeSeparateXYZ")
    baum.links.new(uv, node.inputs["Vector"])
    return node.outputs["X"], node.outputs["Y"]


def mische(baum, faktor, a, b):
    node = baum.nodes.new("ShaderNodeMixRGB")
    baum.links.new(faktor, node.inputs[0])
    for index, wert in enumerate((a, b), 1):
        if isinstance(wert, str):
            node.inputs[index].default_value = farbe(wert)
        else:
            baum.links.new(wert, node.inputs[index])
    return node.outputs["Color"]


def relief(baum, bsdf, quelle, tiefe, staerke):
    bump = baum.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = staerke
    bump.inputs["Distance"].default_value = tiefe
    baum.links.new(quelle, bump.inputs["Height"])
    baum.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])


def fenstermaterial(bpy, name, unten, oben, rahmen):
    transmission = 0 if name in ("kirchentuer", "schallladen") else .11
    mat, baum, bsdf = material(bpy, name, unten, .30 if transmission else .59,
                              transmission=transmission)
    u, v = getrennte_uv(baum)
    # Reflektierter Himmel und dunklere Brüstung sind auch aus größerer Entfernung lesbar.
    glas = mische(baum, rechen(baum, "MULTIPLY", v, .88), unten, oben)
    von_links = rechen(baum, "MINIMUM", u, rechen(baum, "SUBTRACT", 1, u))
    rand = rechen(baum, "MINIMUM", von_links, v)
    von_oben = rechen(baum, "SUBTRACT", 1, v)
    if name in ("kirchenfenster", "kirchentuer"):
        kurve = rechen(baum, "POWER", rechen(baum, "ABSOLUTE", rechen(baum, "MULTIPLY_ADD", u, 2, -1)), .78)
        von_oben = rechen(baum, "SUBTRACT", rechen(baum, "MULTIPLY_ADD", kurve, -.34, 1), v)
    rand = rechen(baum, "LESS_THAN", rechen(baum, "MINIMUM", rand, von_oben), .041)
    falz = rechen(baum, "ABSOLUTE", rechen(baum, "SUBTRACT", u, .50))
    rand = rechen(baum, "MAXIMUM", rand, rechen(baum, "LESS_THAN", falz, .014))
    if name == "schallladen":
        linien = rechen(baum, "FRACT", rechen(baum, "MULTIPLY", v, 14))
        rand = rechen(baum, "MAXIMUM", rand, rechen(baum, "LESS_THAN", linien, .27))
    if name == "glas_laden":
        falz = rechen(baum, "ABSOLUTE", rechen(baum, "SUBTRACT", v, .76))
        rand = rechen(baum, "MAXIMUM", rand, rechen(baum, "LESS_THAN", falz, .017))
    if name == "kirchenfenster":
        muster = rechen(baum, "FRACT", rechen(baum, "MULTIPLY_ADD", u, 4, 0))
        glas = mische(baum, rechen(baum, "LESS_THAN", muster, .31), glas, "697365")
    baum.links.new(mische(baum, rand, glas, rahmen), bsdf.inputs["Base Color"])
    return mat


def baue_materialien(bpy):
    mats = {name: material(bpy, name, *daten)[0] for name, daten in PALETTE.items()}
    for name, (hell, dunkel, fugen, breite, hoehe, fuge) in STEIN.items():
        mat, baum, bsdf = material(bpy, name, hell, .76)
        mats[name] = mat
        zelle = baum.nodes.new("ShaderNodeTexBrick")
        baum.links.new(baum.nodes.new("ShaderNodeTexCoord").outputs["UV"], zelle.inputs["Vector"])
        for key, wert in (("Color1", farbe(hell)), ("Color2", farbe(dunkel)), ("Mortar", farbe(fugen)),
                          ("Scale", 1), ("Mortar Size", fuge), ("Mortar Smooth", fuge*.5),
                          ("Brick Width", breite), ("Row Height", hoehe)):
            zelle.inputs[key].default_value = wert
        baum.links.new(zelle.outputs["Color"], bsdf.inputs["Base Color"])
        relief(baum, bsdf, rechen(baum, "SUBTRACT", 1, zelle.outputs["Fac"]), .027, .30)
    for name, daten in FENSTER.items():
        mats[name] = fenstermaterial(bpy, name, *daten)

    mat, baum, bsdf = material(bpy, "holzlattung", "B38C66", .68)
    mats["holzlattung"] = mat
    u, _ = getrennte_uv(baum)
    ritze = rechen(baum, "LESS_THAN", rechen(baum, "FRACT", rechen(baum, "MULTIPLY", u, 6.5)), .19)
    baum.links.new(mische(baum, ritze, "B18A65", "604936"), bsdf.inputs["Base Color"])
    relief(baum, bsdf, rechen(baum, "SUBTRACT", 1, ritze), .039, .47)

    for name, hell, dunkel in [("rolltor", "919B9C", "5E6B6B"), ("rotes_tor", "BA3C36", "802A27")]:
        mat, baum, bsdf = material(bpy, name, hell, .49)
        mats[name] = mat
        u, v = getrennte_uv(baum)
        fugen = rechen(baum, "LESS_THAN", rechen(baum, "FRACT", rechen(baum, "MULTIPLY", v, 9)), .082)
        belag = mische(baum, fugen, hell, dunkel)
        if name == "rotes_tor":
            zeile = rechen(baum, "ABSOLUTE", rechen(baum, "SUBTRACT", v, .73))
            zeile = rechen(baum, "LESS_THAN", zeile, .051)
            pfosten = rechen(baum, "FRACT", rechen(baum, "MULTIPLY", u, 5))
            felder = rechen(baum, "MULTIPLY", rechen(baum, "GREATER_THAN", pfosten, .085), zeile)
            belag = mische(baum, felder, belag, "425259")
        baum.links.new(belag, bsdf.inputs["Base Color"])
    return mats


def erzeuge_netz(bpy, name, flaechen, mats, sammlung, fase=0):
    from mathutils import Vector

    if not flaechen.polygone:
        return None
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(flaechen.punkte, [], flaechen.polygone)
    mesh.update()
    materialindizes = {key: i for i, key in enumerate(dict.fromkeys(flaechen.material))}
    for key in materialindizes:
        mesh.materials.append(mats[key])
    uv_layer = mesh.uv_layers.new(name="Material UV")
    for polygon, key, uv in zip(mesh.polygons, flaechen.material, flaechen.uv, strict=True):
        polygon.material_index = materialindizes[key]
        if uv is None:
            punkte = [Vector(flaechen.punkte[i]) for i in polygon.vertices]
            start = punkte[0]
            quer = (punkte[1]-start).normalized()
            hoch = polygon.normal.cross(quer).normalized()
            uv = [((punkt-start).dot(quer), (punkt-start).dot(hoch)) for punkt in punkte]
        for i, uv_punkt in zip(polygon.loop_indices, uv, strict=True):
            uv_layer.uv[i].vector = uv_punkt

    obj = bpy.data.objects.new(name, mesh)
    sammlung.objects.link(obj)
    if fase:
        mod = obj.modifiers.new("Lichtkanten", "BEVEL")
        mod.width = fase
        mod.segments = 1
        mod.limit_method = "ANGLE"
        mod.angle_limit = math.radians(31)
    return obj


def mache_schild(bpy, sammlung, mats, daten):
    text, ort, groesse, mat = daten
    name = sammlung.name + "_schild"
    kurve = bpy.data.curves.new(name, "FONT")
    kurve.body = text
    kurve.align_x = "CENTER"
    kurve.align_y = "CENTER"
    kurve.size = groesse
    kurve.space_character = 1.16
    kurve.resolution_u = 4
    kurve.materials.append(mats[mat])
    quelle = bpy.data.objects.new(name + "_satz", kurve)
    sammlung.objects.link(quelle)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(quelle.evaluated_get(depsgraph), depsgraph=depsgraph)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = ort
    obj.rotation_euler.x = math.pi/2
    sammlung.objects.link(obj)
    bpy.data.objects.remove(quelle, do_unlink=True)
    bpy.data.curves.remove(kurve)


def erzeuge_sammlung(bpy, szenenwurzel, bau, mats):
    col = bpy.data.collections.new(bau.name)
    szenenwurzel.children.link(col)
    col["geschosse"] = bau.geschosse
    erzeuge_netz(bpy, bau.name + "_baukoerper", bau.koerper, mats, col, fase=.045)
    erzeuge_netz(bpy, bau.name + "_aussenanlagen", bau.dekor, mats, col, fase=.019)
    erzeuge_netz(bpy, bau.name + "_fassadenmaterial", bau.fassade, mats, col)
    for schild_daten in bau.schilder:
        mache_schild(bpy, col, mats, schild_daten)
    return col


def speichere_bibliothek(bpy, ziel):
    # Gleicher Ordner und os.replace, damit beim Laden nie eine Teil-Datei sichtbar ist.
    zwischenstand = ziel.with_name("." + ziel.stem + "-" + uuid.uuid4().hex + ".blend")
    bpy.context.preferences.filepaths.save_version = 0
    try:
        ergebnis = bpy.ops.wm.save_as_mainfile(filepath=str(zwischenstand), compress=True, copy=True)
        if ergebnis != {"FINISHED"}:
            raise RuntimeError(f"Blender hat die Bibliothek nicht gespeichert: {ergebnis}")
        os.replace(zwischenstand, ziel)
    finally:
        zwischenstand.unlink(missing_ok=True)


def vorschau_szene(bpy, scene, hilfe, entwurf):
    from mathutils import Vector

    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 12 if entwurf else 48
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = .038
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 2
    scene.cycles.transmission_bounces = 2
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1000
    scene.render.resolution_percentage = 40 if entwurf else 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = -.18

    world = bpy.data.worlds.new("stadt2_vorschau_himmel")
    scene.world = world
    world.use_nodes = True
    nodes = world.node_tree.nodes
    sky = nodes.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_disc = False
    sky.sun_elevation = math.radians(39)
    sky.altitude = 310
    background = nodes.get("Background")
    background.inputs["Strength"].default_value = .30
    world.node_tree.links.new(sky.outputs["Color"], background.inputs["Color"])

    sonne = bpy.data.lights.new("stadt2_vorschau_sonne", type="SUN")
    sonne.energy = 2.0
    sonne.angle = math.radians(4)
    licht = bpy.data.objects.new(sonne.name, sonne)
    hilfe.objects.link(licht)
    licht.rotation_euler = Vector((.66, .58, -.94)).to_track_quat("-Z", "Y").to_euler()
    boden = Flaechen()
    boden.markierung("buehne", 0, 0, -.024, 2200, 2200)
    erzeuge_netz(bpy, "stadt2_vorschau_boden", boden,
                 {"buehne": material(bpy, "vorschau_buehne", "B6B8AC", .91)[0]}, hilfe)

    kamera = bpy.data.cameras.new("stadt2_luftbild_45_grad")
    kamera.type = "ORTHO"
    kamera.clip_end = 2000
    objekt = bpy.data.objects.new(kamera.name, kamera)
    hilfe.objects.link(objekt)
    scene.camera = objekt
    return objekt


def eckpunkte(bau, versatz):
    from itertools import product

    from mathutils import Vector

    return [Vector(punkt) + versatz for punkt in product(*bau.grenzen())]


def galerie_orte(bauten, rechts, hoch):
    from mathutils import Vector

    null = Vector((0, 0, 0))
    nach_hinten = Vector((hoch.x, hoch.y, 0)).normalized()
    grundhoehe = nach_hinten.dot(hoch)
    hoehe = 0
    orte = []
    for zeile in REIHEN:
        fenster = []
        for name in zeile:
            ecken = eckpunkte(bauten[name], null)
            quer = [punkt.dot(rechts) for punkt in ecken]
            senk = [punkt.dot(hoch) for punkt in ecken]
            fenster.append((name, min(quer), max(quer), min(senk), max(senk)))
        breite = sum(x1-x0 for _, x0, x1, _, _ in fenster) + (len(zeile)-1)*5.4
        x = -breite/2
        for name, x0, x1, y0, _ in fenster:
            versatz = rechts*(x-x0) + nach_hinten*((hoehe-y0)/grundhoehe)
            orte.append((name, versatz))
            x += x1-x0+5.4
        hoehe += max(y1-y0 for _, _, _, y0, y1 in fenster) + 7.3
    return orte


def rendere_vorschauen(bpy, scene, bauten, sammlungen, namen, entwurf):
    from mathutils import Vector

    for col in sammlungen.values():
        scene.collection.children.unlink(col)
    hilfe = bpy.data.collections.new("_hilfe")
    scene.collection.children.link(hilfe)
    kamera = vorschau_szene(bpy, scene, hilfe, entwurf)
    achse = Vector((.44, -1, math.hypot(.44, 1))).normalized()
    rechts = Vector((-achse.y, achse.x, 0)).normalized()
    hoch = achse.cross(rechts)
    kamera.rotation_euler = (-achse).to_track_quat("-Z", "Y").to_euler()
    ziel = HERE / "vorschau"
    if entwurf:
        ziel /= "entwurf"
    ziel.mkdir(parents=True, exist_ok=True)

    for name in namen:
        if name == "galerie":
            orte = galerie_orte(bauten, rechts, hoch)
        else:
            orte = [(name, Vector((0, 0, 0)))]
        instanzen = []
        ecken = []
        for typ, ort in orte:
            objekt = bpy.data.objects.new("vorschau_" + typ, None)
            objekt.instance_type = "COLLECTION"
            objekt.instance_collection = sammlungen[typ]
            objekt.location = ort
            hilfe.objects.link(objekt)
            instanzen.append(objekt)
            ecken.extend(eckpunkte(bauten[typ], ort))
        quer = [punkt.dot(rechts) for punkt in ecken]
        senk = [punkt.dot(hoch) for punkt in ecken]
        mitte = rechts*((min(quer)+max(quer))/2) + hoch*((min(senk)+max(senk))/2)
        kamera.location = mitte + achse*490
        kamera.data.ortho_scale = max(max(quer)-min(quer), 1.6*(max(senk)-min(senk))) * (
            1.12 if name == "galerie" else 1.23
        )
        datei = ziel / (name + ".png")
        temp = ziel / ("." + name + "-" + uuid.uuid4().hex + ".png")
        scene.render.filepath = str(temp)
        try:
            ergebnis = bpy.ops.render.render(write_still=True)
            if ergebnis != {"FINISHED"}:
                raise RuntimeError(f"Blender hat {name} nicht gerendert: {ergebnis}")
            os.replace(temp, datei)
        finally:
            temp.unlink(missing_ok=True)
        print(f"Vorschau fertig: {datei}", flush=True)
        for objekt in instanzen:
            bpy.data.objects.remove(objekt, do_unlink=True)


def main():
    import bpy

    moegliche_ansichten = ("galerie", *SOLL)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--entwurf", action="store_true", help="Kleine Ansichten für die Bildkontrolle.")
    parser.add_argument("--ansichten", choices=moegliche_ansichten, nargs="+", default=moegliche_ansichten)
    opts = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Stadtbausteine"
    scene.world = None
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1
    bauten = baue_modelle()
    mats = baue_materialien(bpy)
    sammlungen = {name: erzeuge_sammlung(bpy, scene.collection, bau, mats)
                  for name, bau in bauten.items()}

    if not opts.entwurf:
        bpy.context.view_layer.update()
        for ebene in bpy.context.view_layer.layer_collection.children:
            ebene.exclude = ebene.name != "mfh_1"
        bpy.context.view_layer.update()
        speichere_bibliothek(bpy, HERE / "stadt2.blend")
        print("Bibliothek fertig: stadt2.blend", flush=True)
    rendere_vorschauen(bpy, scene, bauten, sammlungen, opts.ansichten, opts.entwurf)


if __name__ == "__main__":
    main()

