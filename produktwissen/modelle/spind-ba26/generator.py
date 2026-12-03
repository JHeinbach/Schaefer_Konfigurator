"""Inhalt: Generator Kleiderspind BA26 (SCHÄFER Betriebseinrichtungen), parametrisch.

Geometrie aus dem Hersteller-CAD „KL 3-300 S-Loch Sitzbank BA26“ (schaefer-konfigurator-live/data/cad/ba26, Belegklasse A)
Schnitt für Schnitt ausgelesen (Werkzeuge: modelle/werkzeuge/cad/). Alle Blechteile sind als Mittellinie + Lochbild je Schenkel
beschrieben (kern.blech.kantteil), damit Kantungen, Radien, Falze und Lochungen dem Original entsprechen.

Aufruf:  ~/.venv-pw/bin/python generator.py [--abteile 3] [--breite 300] [--unterbau sitzbank|fuesse|sockel]
                                            [--korpus 7035] [--tuer 7035] [--aus <ordner>] [--render]
Achsen (Blender): X rechts, −Y vorne, Z oben. Ursprung: Boden unter der Mitte der Korpus-Grundfläche.
KU = Korpusunterkante; alle Höhen unten sind „über KU“ (KU = 372,95 mit Sitzbank, laut CAD).

Belegklassen je Teil im glTF-Extra `verification_level`:
  A  = aus dem CAD gemessen (3 × 300, Sitzbank)
  C  = aus A abgeleitet (andere Abteilzahl/-breite: gleiche Teilung je Abteil; Türbreite = Abteilbreite − 44)
  D  = Annahme (Füße/Sockel-Form, Öffnungswinkel, Werkstoffe ohne Beleg)
"""
import argparse
import json
import math
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import bpy  # noqa: E402,F401
import bmesh  # noqa: E402

from kern import beschlaege as bs, blech, export, geo, lochung, material, pruefung, render, szene  # noqa: E402

Q = "Hersteller-CAD KL 3-300 S-Loch Sitzbank BA26 (data/cad/ba26), Schnittauswertung 2026-12"
T = 500.0                    # Korpustiefe; KV bei y = −250
H_SEITE = 1750.25            # Seitenwand-Höhe über KU
TB = 0.55                    # Blechdicke Wände/Tür
TD = 0.75                    # Blechdicke Grundboden/Deckel/Hutboden
RASTER = [252.2, 308.0, 363.8, 447.5, 587.0, 698.6, 866.0, 1033.4, 1145.0, 1284.5, 1368.2, 1424.0, 1479.8]
S_DM = [7, 7, 7, 7, 6, 5, 4, 3]          # S-Lochung, Reihe 1 = an der Türkante
TUER_UK, TUER_H = 59.0, 1649.0           # über KU
SCHLOSS_Z = 883.5                         # Achse Drehverschluss über KU
SITZBANK_KU = 372.95
MUSTER = {"s": "S-Lochung 2 × 8 Reihen, Ø 7/7/7/7/6/5/4/3 von der Kante, Teilung 15 (A)",
          "glatt": "glatt ohne Lochung (Konfigurator-Doku, C)",
          "lochstreifen": "Lochstreifen senkrecht, Ø 6, 60° versetzt, Teilung 11, 5 Spalten (Annahme D)"}
SPS_GRAU, SPS_HELL = "#A5ADB1", "#F4F4F4"   # CAD-Farben Rosette/Knauf


def ex(cid, name, gruppe, klasse="A", quelle=Q, mat="Stahlblech pulverbeschichtet"):
    return bs.extras(cid, name, gruppe, klasse, quelle, mat)


def rund(d, u, v, seg=18):
    return geo.kreis(d / 2, seg, u, v)


def rechteck(su, sv, u, v):
    """Rechteckausschnitt: su entlang der Extrusion (u), sv entlang des Schenkels (v)."""
    return geo.rechteck(su, sv, u, v)


class Spind:
    def __init__(self, abteile=3, breite=300.0, unterbau="sitzbank", muster="s"):
        self.n, self.b, self.unterbau, self.muster = abteile, float(breite), unterbau, muster
        self.B = self.n * self.b
        self.ku = {"sitzbank": SITZBANK_KU, "fuesse": 150.0, "sockel": 100.0}[unterbau]
        self.kl = "A" if (abteile == 3 and breite == 300) else "C"
        self.kl_abteil = "A" if breite == 300 else "C"

    # Lagen --------------------------------------------------------------------------------------------------
    def xc(self, i):
        return -self.B / 2 + self.b * (i + 0.5)

    def xm(self, i):                      # Mittelwand i (1 … n−1)
        return -self.B / 2 + self.b * i

    def tuer_x(self, i):                  # linke/rechte Türkante
        tb = self.b - 44.0
        return self.xc(i) - tb / 2, self.xc(i) + tb / 2

    def scharnier_x(self, i):
        return self.tuer_x(i)[1] - 11.0

    def schloss_x(self, i):
        return self.tuer_x(i)[0] + 36.0

    def z(self, zr):
        return self.ku + zr

    # Bau ----------------------------------------------------------------------------------------------------
    def bauen(self, korpus_ral="7035", tuer_ral="7035"):
        szene.neu()
        self.w = szene.produkt(f"SPIND_BA26_{self.n}x{int(self.b)}", {
            "produkt": "Kleiderspind BA26", "abteile": self.n, "abteilbreite_mm": self.b, "unterbau": self.unterbau,
            "ursprung": "Boden unter Mitte Korpus-Grundfläche", "quelle": Q})
        self.m_korpus = material.ral(korpus_ral, "ZONE_BODY")
        self.m_tuer = material.ral(tuer_ral, "ZONE_DOOR")
        self.m_zink = material.werkstoff("MAT_ZINC")
        self.m_schwarz = material.werkstoff("MAT_BLACK_PLASTIC")
        self.m_stahl_sw = material.basis("MAT_STEEL_BLACK", material.hex_zu_linear("#202124"), 0.3, 0.45,
                                         extras={"werkstoff": "Stahlrohr schwarz pulverbeschichtet (Foto B)"})
        self.m_sps_grau = material.basis("MAT_SPS_ROSETTE", material.hex_zu_linear(SPS_GRAU), 0.0, 0.45,
                                         extras={"werkstoff": "Kunststoff, CAD-Farbe 165/173/177"})
        self.m_sps_hell = material.basis("MAT_SPS_KNAUF", material.hex_zu_linear(SPS_HELL), 0.0, 0.4,
                                         extras={"werkstoff": "Kunststoff, CAD-Farbe 244/244/244"})
        self.seitenwaende()
        self.mittelwaende()
        self.grundboden()
        self.deckel()
        self.rueckwand()
        for i in range(self.n):
            self.tuer(i)
            self.innen(i)
        for i in range(1, self.n):
            self.kabeltuelle(i)
        {"sitzbank": self.sitzbank, "fuesse": self.fuesse, "sockel": self.sockel}[self.unterbau]()
        return self.w

    # Korpus ---------------------------------------------------------------------------------------------------
    def seitenwaende(self):
        # Mittellinie (x, y) der linken Seitenwand: Falz am Außenblech, Rückkantung, Kastenprofil 19 × 28 vorn,
        # Außenblech, hintere Kantung mit 45°-Kröpfung (Anlage Rückwand). Höhe 0 … 1750,25 über KU.
        x0 = -self.B / 2
        ml = [(0.925, -209.55), (0.925, -222.275), (18.725, -222.275), (18.725, -249.725), (0.275, -249.725),
              (0.275, 249.725), (27.0, 249.725), (35.45, 241.275), (47.0, 241.275)]
        loe = {
            1: {"ausschnitte": [rechteck(13.0, 9.0, h, 9.075) for h in RASTER] +
                              [rund(3.4, h + 18.5, 11.425) for h in RASTER]},
            2: {"ausschnitte": [rechteck(9.95, 1.0, 62.7 + k * 11.4, 19.725) for k in range(145)] +
                              [rechteck(1.5, 14.0, h, 16.725) for h in (55.45, 1711.55)]},
            4: {"ausschnitte": [rund(10.0, zz, yy + 249.725) for yy, zz in
                                ((100.0, 38.15), (-180.0, 100.4), (-180.0, 900.4), (-180.0, 1700.4), (100.0, 1700.4))]},
            5: {"ausschnitte": [rund(7.0, h, 9.835) for h in (252.2, 308.0, 1424.0, 1479.8)]},
        }
        for seite, achse, xs in (("L", "X", x0), ("R", "-X", -x0)):
            bm = bmesh.new()
            blech.kantteil(bm, ml, TB, H_SEITE, loecher=loe, matrix=blech.lage(achse, "Y", "Z", (xs, 0, self.ku)))
            geo.objekt(f"SEITENWAND_{seite}", bm, self.m_korpus, eltern=self.w,
                       extras=ex("BA26-SEITENWAND", f"Seitenwand {seite} mit Kastenprofil 19 × 28", "korpus"))

    def mittelwaende(self):
        ml = [(9.73, 239.275), (0.0, 239.275), (0.0, -222.225), (18.725, -222.225), (18.725, -248.175),
              (-18.725, -248.175), (-18.725, -222.225), (-1.045, -222.225), (-1.045, -229.95)]
        z0 = 53.05                              # Mittelwand beginnt 53,05 über KU; Lochhöhen unten über KU
        loe = {
            0: [rund(3.4, h, 3.95) for h in (350.5, 685.5, 1020.5, 1355.5)],
            1: [rechteck(13.0, 9.0, h, 11.225) for h in RASTER] +
               [rund(7.0, 1724.59, 239.275 - yy) for yy in (-195.45, 204.55)],
            2: [rechteck(13.0, 9.0, h, 9.5) for h in RASTER] + [rund(3.4, h + 18.5, 12.35) for h in RASTER],
            6: [rechteck(13.0, 9.0, h, 9.225) for h in RASTER] + [rund(3.4, h + 18.5, 6.475) for h in RASTER],
        }
        loe = {k: {"ausschnitte": [geo.verschieben2d(p, -z0, 0.0) for p in v]} for k, v in loe.items()}
        for i in range(1, self.n):
            bm = bmesh.new()
            blech.kantteil(bm, ml, TB, 1749.75 - z0, loecher=loe,
                           matrix=blech.lage("X", "Y", "Z", (self.xm(i), 0, self.z(z0))))
            geo.objekt(f"MITTELWAND_{i}", bm, self.m_korpus, eltern=self.w,
                       extras=ex("BA26-MITTELWAND", "Mittelwand mit Frontprofil 38 × 26", "korpus", self.kl_abteil))

    def _querteil_matrix(self, x_start):
        # Querschnitt in (y, z), Extrusion entlang x
        return blech.lage("Y", "Z", "X", (x_start, 0, self.ku))

    def grundboden(self):
        x_start, laenge = -self.B / 2 + 0.55, self.B - 1.1
        ml = [(216.55, 0.375), (239.175, 0.375), (239.175, 69.625), (-221.075, 69.625), (-221.075, 55.625),
              (-249.075, 55.625), (-249.075, 0.375), (-224.825, 0.375), (-224.825, 7.0)]
        u = lambda x: x - x_start          # noqa: E731
        stufe, blende, oben, unten_v, unten_h = [], [], [], [], []
        for i in range(self.n):
            xc = self.xc(i)
            stufe += [rund(6.1, u(self.scharnier_x(i)), 20.875), rechteck(14.56, 9.0, u(self.schloss_x(i)), 16.875)]
            for k in range(12):
                xx = u(xc - 82.39 + 15 * k)
                blende += [rund(7.0, xx, 55.625 - zz) for zz in (10.5, 25.5, 40.5)]
                oben += [rund(7.0, xx, 239.175 - yy) for yy in (174.55, 189.55, 204.55, 219.55)]
                unten_v.append(rund(7.0, xx, 5.625))
        for xs in (-1, 1):
            stufe += [rund(2.2, u(xs * (self.B / 2 - 17.88)), -221.075 - yy) for yy in (-241.7, -238.5, -235.3)]
            oben += [rund(11.7, u(xs * (self.B / 2 - 31.05)), 239.175 - yy) for yy in (-210.45, 210.55)]
            for d_ in (49.7, 73.7):
                unten_v.append(rund(4.9, u(xs * (self.B / 2 - d_)), 12.375))
                unten_h.append(rund(4.9, u(xs * (self.B / 2 - d_)), 10.15))
        for i in range(1, self.n):
            xm = self.xm(i)
            stufe += [rechteck(1.5, 11.0, u(xm + dx), 18.375) for dx in (-18.5, 18.5)]
            oben += [rechteck(3.4, 4.83, u(xm + 9.73), 239.175 - yy) for yy in (-179.45, 10.55, 200.55)]
        bm = bmesh.new()
        blech.kantteil(bm, ml, TD, laenge, r=TD, loecher={0: {"ausschnitte": unten_h}, 2: {"ausschnitte": oben},
                                                          4: {"ausschnitte": stufe}, 5: {"ausschnitte": blende},
                                                          6: {"ausschnitte": unten_v}},
                       matrix=self._querteil_matrix(x_start))
        geo.objekt("GRUNDBODEN", bm, self.m_korpus, eltern=self.w,
                   extras=ex("BA26-GRUNDBODEN", "Grundboden mit gelochter Sockelblende und Zapfenlager", "korpus",
                             self.kl))

    def deckel(self):
        x_start, laenge = -self.B / 2 + 1.1, self.B - 2.2
        ml = [(-221.075, 1696.95), (-221.075, 1711.375), (-249.075, 1711.375), (-249.075, 1750.625),
              (245.125, 1750.625), (245.125, 1724.475), (241.925, 1724.475), (241.925, 1739.55),
              (239.675, 1739.55), (239.675, 1721.0)]
        u = lambda x: x - x_start          # noqa: E731
        ruecken, oben = [], []
        for i in range(self.n):
            ruecken += [rund(6.1, u(self.scharnier_x(i)), 20.875),
                        rechteck(14.56, 9.0, u(self.schloss_x(i)), 16.875)]
            for k in range(12):
                xx = u(self.xc(i) - 82.5 + 15 * k)
                oben += [rund(7.0, xx, yy + 249.075) for yy in (170.5, 185.5, 200.5, 215.5)]
        for xs in (-1, 1):
            ruecken += [rund(2.2, u(xs * (self.B / 2 - 17.88)), -221.075 - yy) for yy in (-241.7, -238.5, -235.3)]
            oben += [rund(7.9, u(xs * (self.B / 2 - 12.0)), -237.45 + 249.075),
                     rund(7.9, u(xs * (self.B / 2 - 17.5)), 230.1 + 249.075)]
        for i in range(1, self.n):
            xm = self.xm(i)
            ruecken.append(geo.abgerundetes_rechteck(40.22, 19.9, 2.0, 3, u(xm), -221.075 + 232.28))
            oben += [rund(16.2, u(xm + 0.25), -228.95 + 249.075),
                     rechteck(3.4, 4.83, u(xm + 5.73), -179.45 + 249.075),
                     rechteck(3.4, 4.83, u(xm + 5.73), 200.55 + 249.075),
                     rechteck(3.5, 30.0, u(xm), 8.05 + 249.075)]
        bm = bmesh.new()
        blech.kantteil(bm, ml, TD, laenge, r=TD, loecher={1: {"ausschnitte": ruecken}, 3: {"ausschnitte": oben}},
                       matrix=self._querteil_matrix(x_start))
        geo.objekt("DECKEL", bm, self.m_korpus, eltern=self.w,
                   extras=ex("BA26-DECKEL", "Deckel mit Lüftungslochung, Zapfenlager, Rückwand-Falz", "korpus",
                             self.kl))

    def rueckwand(self):
        rb = self.B - 1.5
        x0 = -rb / 2
        aus = []
        for xs in (-1, 1):
            aus += [geo.rechteck(9.0, 13.0, xs * (self.B / 2 - 10.2) - x0, h - 0.55) for h in RASTER]
            aus += [rund(3.5, xs * (self.B / 2 - 12.5) - x0, h + 18.5 - 0.55, 24) for h in RASTER]
            aus.append(geo.rechteck(14.0, 6.5, xs * (self.B / 2 - 20.0) - x0, 1729.3 - 0.55))
        aus.append(geo.rechteck(14.0, 14.0, -self.B / 2 + 17.75 - x0, 1693.55 - 0.55))
        for i in range(1, self.n):
            xm = self.xm(i)
            aus += [geo.rechteck(3.4, 4.83, xm + 5.73 - x0, h - 0.55) for h in (350.5, 685.5, 1020.5, 1355.5)]
            aus.append(geo.rechteck(14.0, 6.5, xm + (20.0 if xm < 0 else -20.0) - x0, 1729.3 - 0.55))
        bm = bmesh.new()
        lochung.lochblech(bm, geo.rechteck_ecken(0, 0, rb, 1736.0), [], 0.6, "XZ", 240.4, (x0, 0, self.z(0.55)),
                          ausschnitte=aus)
        geo.objekt("RUECKWAND", bm, self.m_korpus, eltern=self.w,
                   extras=ex("BA26-RUECKWAND", "Rückwand 0,6 mm, im Deckelfalz geführt", "korpus", self.kl))

    # Tür, Zapfen, Drehverschluss ---------------------------------------------------------------------------
    def tuer(self, i):
        xl, xr = self.tuer_x(i)
        tb = xr - xl
        ax, ay = self.scharnier_x(i), -241.95
        tuer = szene.bewegung(f"tuer_{i + 1}", f"Tür Abteil {i + 1}", "door", f"TUER_{i + 1}_DREH", self.w,
                              (ax, ay, self.z(TUER_UK + TUER_H / 2)), "rotate", "Z", 0.0, 110.0,
                              anschlag="Öffnungswinkel im CAD nicht angegeben; 110° kollisionsfrei geprüft (D)",
                              hinweis="Zapfenband: Zapfen in Deckel und Grundboden, Achse 11 mm von der Türkante")
        # Türblatt: Querschnitt (x, y), Extrusion über die Höhe; Schenkel 2 = Front mit S-Lochung + Schlossausschnitt
        ml = [(9.0, -230.725), (0.275, -230.725), (0.275, -249.175), (tb - 0.275, -249.175), (tb - 0.275, -230.725),
              (tb - 34.725, -230.725), (tb - 34.725, -248.525), (tb - 46.45, -248.525)]
        aus = [geo.abgerundetes_rechteck(21.5, 16.2, 2.0, 4, SCHLOSS_Z - TUER_UK, 35.725)]
        felder = []
        if self.muster == "s":                  # S-Lochung (A); 400er-Tür: 18 Spalten gleicher Teilung (C)
            nsp = 12 if self.b == 300 else 12 + int((self.b - 300) // 15)
            c0 = tb / 2 - (nsp - 1) * 7.5 - 0.11 - 0.275
            for j, d_ in enumerate(S_DM):
                for k in range(nsp):
                    v = c0 + 15 * k
                    aus.append(rund(float(d_), 100.0 + 15 * j, v))
                    aus.append(rund(float(d_), TUER_H - 100.0 - 15 * j, v))
        elif self.muster == "lochstreifen":     # senkrechtes Lochband, Ø 6, 60° versetzt, Teilung 11, 5 Spalten (D)
            px, py = 11.0, 11.0 * math.sin(math.radians(60))     # px entlang der Höhe, py quer (Spaltenabstand)
            nx = int((TUER_H - 2 * 100.0) // px)
            felder.append(lochung.Feld(100.0, tb / 2 - 0.275 - 2.5 * py, nx, 5, px, py,
                                       {"form": "rund", "d": 6.0}, versetzt=True, name="LOCHSTREIFEN"))
        bm = bmesh.new()
        blech.kantteil(bm, ml, TB, TUER_H, loecher={2: {"ausschnitte": aus, "felder": felder}},
                       matrix=blech.lage("X", "Y", "Z", (xl, 0, self.z(TUER_UK))))
        geo.objekt(f"TUER_{i + 1}", bm, self.m_tuer, eltern=tuer.knoten,
                   extras=dict(ex(f"BA26-TUER-{self.muster.upper()}", f"Tür {MUSTER[self.muster]}, Bandkasten 34 × 19",
                                  "tuer", self.kl_abteil if self.muster == "s" else ("C" if self.muster == "glatt"
                                                                                       else "D")),
                               lochung=MUSTER[self.muster]))
        # Ober-/Unterkantung (Zapfenloch 10 × 8,6, Durchgang 13 × 13 für Stangenschloss-Variante)
        for name, zz in (("U", TUER_UK + 0.275), ("O", TUER_UK + TUER_H - 0.275)):
            bm = bmesh.new()
            lochung.lochblech(bm, geo.rechteck_ecken(xl + 3.09, -248.35, xr - 2.74, -230.45), [], TB, "XY",
                              self.z(zz) - TB / 2, ausschnitte=[geo.abgerundetes_rechteck(10.0, 8.6, 3.0, 3, ax, ay),
                                                                geo.rechteck(13.0, 13.0, self.schloss_x(i), -238.45)])
            geo.objekt(f"TUER_{i + 1}_KANTUNG_{name}", bm, self.m_tuer, eltern=tuer.knoten,
                       extras=ex("BA26-TUER-KANTUNG", f"Tür {'Unter' if name == 'U' else 'Ober'}kantung 19", "tuer",
                                 self.kl_abteil))
        # Zapfen (fest im Korpus): unten Grundboden-Stufe -> Tür, oben Tür -> Deckelrücken
        for name, z0, z1 in (("U", 55.0, TUER_UK + 4.0), ("O", TUER_UK + TUER_H - 4.0, 1712.2)):
            bm = bmesh.new()
            geo.zylinder(bm, 2.9, z1 - z0, (ax, ay, self.z((z0 + z1) / 2)), "Z", 16)
            geo.objekt(f"ZAPFEN_{i + 1}_{name}", bm, self.m_zink, eltern=self.w,
                       extras=ex("BA26-ZAPFEN", "Türzapfen Ø 5,8", "scharnier", "C",
                                 Q + " (Lage und Lochmaß Ø 6,1 A; Zapfen selbst nicht im CAD)", "Stahl verzinkt"))
        self.drehverschluss(i, tuer)

    def drehverschluss(self, i, tuer):
        sx, sz = self.schloss_x(i), self.z(SCHLOSS_Z)
        yf = -249.45                                   # Türfront
        bm = bmesh.new()   # Rosette: Rahmen mit Mulde + Boden, Körper durch den Türausschnitt, Klemmplatte innen
        geo.platte(bm, geo.abgerundetes_rechteck(25.6, 46.0, 4.0, 4), [geo.abgerundetes_rechteck(22.6, 43.0, 3.0, 4)],
                   12.0, "XZ", yf - 16.65, (sx, 0, sz))
        geo.platte(bm, geo.abgerundetes_rechteck(25.6, 46.0, 4.0, 4), [], 4.65, "XZ", yf - 4.65, (sx, 0, sz))
        geo.quader_ecken(bm, sx - 7.6, yf, sz - 10.25, sx + 7.6, -248.7, sz + 10.25)
        geo.quader_ecken(bm, sx - 10.0, -248.7, sz - 12.75, sx + 10.0, -243.7, sz + 12.75)
        geo.quader_ecken(bm, sx - 7.4, -243.7, sz - 7.35, sx + 7.4, -227.6, sz + 7.35)
        geo.objekt(f"SPS_ROSETTE_{i + 1}", bm, self.m_sps_grau, eltern=tuer.knoten,
                   extras=ex("SPS-ROSETTE", "Drehverschluss: Rosette mit Mulde 25,6 × 46", "schloss", "A",
                             Q + " (Innenform der Mulde C)", "Kunststoff"))
        sb = szene.bewegung(f"schloss_{i + 1}", f"Drehverschluss Abteil {i + 1}", "custom", f"SPS_{i + 1}_DREH",
                            tuer.knoten, (sx, yf, sz), "rotate", "Y", 0.0, 90.0,
                            anschlag="0° Vorreiber waagerecht hinter dem Profil (zu), 90° senkrecht (auf)")
        bm = bmesh.new()   # Knauf: Scheibe in der Mulde + Griffsteg
        geo.zylinder(bm, 11.1, 3.0, (sx, yf - 6.15, sz), "Y", 32)
        geo.quader_ecken(bm, sx - 3.0, yf - 13.95, sz - 11.15, sx + 3.0, yf - 7.65, sz + 11.15, fase=1.2)
        geo.zylinder(bm, 4.0, 24.0, (sx, yf - 4.65 + 12.0 + 0.0, sz), "Y", 16)            # Welle bis −229,4
        geo.objekt(f"SPS_KNAUF_{i + 1}", bm, self.m_sps_hell, eltern=sb.knoten,
                   extras=ex("SPS-KNAUF", "Drehknauf 22,2 × 22,3", "schloss", "A", Q + " (Griffform C)",
                             "Kunststoff"))
        bm = bmesh.new()
        geo.quader_ecken(bm, sx - 4.0, -227.6, sz - 4.0, sx + 4.0, -226.4, sz + 4.0)      # Vierkant
        geo.quader_ecken(bm, sx - 7.4, -226.4, sz - 7.35, sx + 7.4, -221.4, sz + 7.35)    # Mutter 14,8 × 5
        geo.objekt(f"SPS_MUTTER_{i + 1}", bm, self.m_zink, eltern=sb.knoten,
                   extras=ex("SPS-MUTTER", "Befestigungsmutter Vorreiber", "schloss", "A", Q, "Stahl verzinkt"))
        # Vorreiber 60,5 × 15,5 × 3, gekröpft. Im CAD durchdringt er die Profil-Rückkante um 1,45 mm -> 1,5 mm
        # weiter nach innen gelegt (Kröpfung 7,5 statt 6), damit er hinter der Kante greift (Konflikt dokumentiert).
        ml = [(7.5, -227.95), (-12.65, -227.95), (-19.15, -220.45), (-53.0, -220.45)]
        bm = bmesh.new()
        blech.kantteil(bm, ml, 3.0, 15.5, r=1.5, matrix=blech.lage("X", "Y", "Z", (sx, 0, sz - 7.75)))
        geo.objekt(f"SPS_VORREIBER_{i + 1}", bm, self.m_zink, eltern=sb.knoten,
                   extras=ex("BURG-VORREIBER", "Vorreiber gekröpft 60,5", "schloss", "A",
                             Q + " (Kröpfung +1,5 mm korrigiert, C)", "Stahl verzinkt"))
        szene.bedingung(tuer.id, {"bewegung": sb.id, "wert": 90.0}, "Tür nur bei geöffnetem Drehverschluss")

    # Innenleben ---------------------------------------------------------------------------------------------
    def innen(self, i):
        xc = self.xc(i)
        links = -self.B / 2 + 0.55 if i == 0 else self.xm(i) + 0.27      # Innenfläche der Wand links
        rechts = self.B / 2 - 0.55 if i == self.n - 1 else self.xm(i + 1) - 0.27
        hb = rechts - links - 1.4                                         # Hutboden 298 bei 300er-Abteil
        bm = bmesh.new()
        blech.schale(bm, hb, 460.0, TD, {"u-": (25.0, 10.6), "u+": (25.0, 10.6), "v-": 24.25, "v+": 24.25}, TD,
                     matrix=blech.lage("X", "Y", "-Z", (links + 0.7, -220.55, self.z(1451.0))))
        geo.objekt(f"HUTBODEN_{i + 1}", bm, self.m_korpus, eltern=self.w,
                   extras=ex("BA26-HUTBODEN", "Hutboden 298 × 460, Kantung 25", "innen", self.kl_abteil))
        # Kleiderstange Ovalrohr 30 hoch × 15 tief zwischen zwei Haltern 10 × 50 × 85 (Hüllmaß A)
        sl = rechts - links - 2.0
        oval = [(7.45 * math.cos(2 * math.pi * k / 32), 15.0 * math.sin(2 * math.pi * k / 32)) for k in range(32)]
        bm = bmesh.new()
        geo.platte(bm, oval, [[(6.45 * x / 7.45, 14.0 * y / 15.0) for x, y in oval]], sl, "YZ", links + 1.0,
                   (0, 9.45, self.z(1371.55)))
        geo.objekt(f"KLEIDERSTANGE_{i + 1}", bm, self.m_zink, eltern=self.w, glatt_winkel=40,
                   extras=ex("BA26-STANGE", "Kleiderstange Ovalrohr 30 × 15", "innen", self.kl_abteil,
                             Q + " (Wandstärke 1 C)", "Stahl verzinkt"))
        for k, (xa, xb) in enumerate(((links, links + 10.0), (rechts - 10.0, rechts))):
            bm = bmesh.new()
            wand = (xa, xa + 1.5) if k == 0 else (xb - 1.5, xb)
            tasche = (xa + 1.5, xb) if k == 0 else (xa, xb - 1.5)
            geo.quader_ecken(bm, wand[0], -16.1, self.z(1342.85), wand[1], 34.0, self.z(1427.85))
            geo.quader_ecken(bm, tasche[0], 0.0, self.z(1353.0), tasche[1], 18.9, self.z(1356.0))   # Auflage
            geo.objekt(f"STANGENHALTER_{i + 1}_{k + 1}", bm, self.m_zink, eltern=self.w,
                       extras=ex("BA26-STANGENHALTER", "Stangenhalter 10 × 50 × 85", "innen", "A",
                                 Q + " (Hüllmaß A, Form C)", "Stahl verzinkt"))
        for k, dx in enumerate((-58.45, -0.4, 57.5)):
            ml = [(19.4, 1371.5), (19.4, 1389.05), (-0.6, 1389.05), (-0.6, 1332.05), (12.0, 1332.05), (12.0, 1342.0)]
            bm = bmesh.new()
            blech.kantteil(bm, ml, 3.0, 8.0, r=2.0, matrix=blech.lage("Y", "Z", "X", (xc + dx - 4.0, 0, self.ku)))
            geo.objekt(f"HAKEN_{i + 1}_{k + 1}", bm, self.m_schwarz, eltern=self.w,
                       extras=ex("BA26-HAKEN", "Kleiderhaken verschiebbar", "innen", "A", Q + " (Hakenform C)",
                                 "Kunststoff schwarz"))

    def kabeltuelle(self, i):
        xm = self.xm(i) + 0.25
        bm = bmesh.new()
        geo.zylinder(bm, 10.5, 1.85, (xm, -228.95, self.z(1751.925)), "Z", 32)
        geo.zylinder(bm, 7.8, 4.0, (xm, -228.95, self.z(1749.0)), "Z", 32)
        geo.objekt(f"TUELLE_{i}", bm, self.m_schwarz, eltern=self.w,
                   extras=ex("BA26-TUELLE", "Abdeckkappe Ø 21 (Deckelbohrung Ø 16)", "korpus", "A", Q, "Kunststoff"))

    # Unterbau -----------------------------------------------------------------------------------------------
    @staticmethod
    def _rohr(bm, x0, y0, z0, x1, y1, z1, wand=2.0):
        """Quadratrohr achsparallel zwischen zwei Eckpunkten; Längsachse = längste Kante."""
        dx, dy, dz = x1 - x0, y1 - y0, z1 - z0
        lang = max(dx, dy, dz)
        if lang == dz:
            geo.platte(bm, geo.rechteck_ecken(x0, y0, x1, y1),
                       [geo.rechteck_ecken(x0 + wand, y0 + wand, x1 - wand, y1 - wand)], dz, "XY", z0)
        elif lang == dx:
            geo.platte(bm, geo.rechteck_ecken(y0, z0, y1, z1),
                       [geo.rechteck_ecken(y0 + wand, z0 + wand, y1 - wand, z1 - wand)], dx, "YZ", x0)
        else:
            geo.platte(bm, geo.rechteck_ecken(x0, z0, x1, z1),
                       [geo.rechteck_ecken(x0 + wand, z0 + wand, x1 - wand, z1 - wand)], dy, "XZ", y0)

    def sitzbank(self):
        gx = self.B / 2 - 3.0                       # Gestellbreite 894 bei B = 900 (A)
        q = "Hersteller-CAD BA26 Sitzbank"
        bm = bmesh.new()
        for xs in (-1, 1):
            xa, xb = sorted((xs * gx, xs * (gx - 30.0)))
            for ya in (-535.0, 220.0):
                self._rohr(bm, xa, ya, 12.9, xb, ya + 30.0, 373.0)                        # Fußrohr 360
            self._rohr(bm, xa, -505.0, 342.9, xb, 220.0, 373.0)                          # Stirnrohr 725
            ya_, yb_ = -504.0, -301.0
            xa2, xb2 = sorted((xs * (gx - 31.0), xs * (gx - 61.0)))
            self._rohr(bm, xa2, ya_, 348.0, xb2, yb_, 372.9)                             # Lattenträger
        for ya in (-535.0, 220.0):
            self._rohr(bm, -gx + 30.0, ya, 343.0, gx - 30.0, ya + 30.0, 373.0)            # Traverse 834
        geo.objekt("SITZBANK_GESTELL", bm, self.m_stahl_sw, eltern=self.w,
                   extras=ex("BA26-SB-GESTELL", "Sitzbankgestell Quadratrohr 30 × 30 × 2", "sitzbank", self.kl, q,
                             "Stahl schwarz"))
        k = 0
        for xs in (-1, 1):
            for ya in (-520.0, 235.0):
                k += 1
                xm_ = xs * (gx - 15.0)
                bm = bmesh.new()
                geo.quader(bm, 30.0, 30.0, 10.0, (xm_, ya, 5.0), fase=1.5)
                geo.zylinder(bm, 4.0, 33.0, (xm_, ya, 26.5), "Z", 16)                    # M8 bis 43 (A)
                geo.objekt(f"GLEITER_{k}", bm, self.m_schwarz, eltern=self.w,
                           extras=ex("BA26-GLEITER", "Stellgleiter 30 × 30 mit M8", "sitzbank", "A", q + " (Form C)",
                                     "Kunststoff/Stahl"))
                bs.schraube_iso4762(f"SB_SCHRAUBE_{k}", 8, 35, (xs * (gx - 19.6), ya, 357.95), (xs, 0, 0),
                                    eltern=self.w, mat="MAT_ZINC", gruppe="sitzbank")
                bm = bmesh.new()
                geo.zylinder(bm, 9.5, 2.5, (xs * (gx + 1.25), ya, 357.95), "X", 24)
                geo.objekt(f"SB_KAPPE_{k}", bm, self.m_schwarz, eltern=self.w,
                           extras=ex("BA26-SB-KAPPE", "Abdeckkappe Ø 19 Montageöffnung", "sitzbank", "A", q,
                                     "Kunststoff"))
        m_holz = material.holz("MAT_BEECH_SLAT", massstab_m=0.9, hell="#E6D0AA", dunkel="#D2B288", maserung=14.0)
        for j in range(3):
            y1 = -255.3 - j * 100.0
            bm = bmesh.new()
            geo.quader_ecken(bm, -self.B / 2 + 1.0, y1 - 94.4, 373.0, self.B / 2 - 1.0, y1, 397.0, fase=2.0)
            geo.objekt(f"SITZLATTE_{j + 1}", bm, m_holz, eltern=self.w,
                       extras=ex("BA26-LATTE", "Sitzlatte 94,4 × 24", "sitzbank", self.kl, q + " (Holzart B)",
                                 "Buche massiv, lackiert"))

    def fuesse(self):
        q = "Konfigurator/Datenblatt: Füße 150 mm (C); Form laut Foto konisch (Konflikt, D)"
        for k, xx in enumerate((-self.B / 2 + 40.0, self.B / 2 - 40.0)):
            for yy in (-210.0, 210.0):
                bm = bmesh.new()
                geo.drehteil(bm, [(0.0, 0.0), (14.0, 0.0), (14.0, 8.0), (11.0, 9.0), (16.0, self.ku - 2.0),
                                  (20.0, self.ku - 2.0), (20.0, self.ku), (0.0, self.ku)], 32, (xx, yy, 0.0), "Z")
                geo.objekt(f"FUSS_{k + 1}_{'V' if yy < 0 else 'H'}", bm, self.m_stahl_sw, eltern=self.w,
                           extras=ex("BA26-FUSS", "Fuß 150 mit Stellgleiter", "unterbau", "D", q, "Stahl schwarz"))

    def sockel(self):
        bm = bmesh.new()
        blech.schale(bm, self.B - 40.0, T - 40.0, 1.0, {"u-": self.ku, "u+": self.ku, "v-": self.ku, "v+": self.ku},
                     1.0, matrix=blech.lage("X", "Y", "-Z", (-self.B / 2 + 20.0, -T / 2 + 20.0, self.ku)))
        geo.objekt("SOCKEL", bm, self.m_stahl_sw, eltern=self.w,
                   extras=ex("BA26-SOCKEL", "Sockel 100, 20 mm zurückgesetzt", "unterbau", "D",
                             "Fotos (105 ± 15) / Shop 100 mm (B); Rücksprung Annahme", "Stahl schwarz"))


def clips_anlegen():
    clips = []
    for b in szene.bewegungen():
        if b.id.startswith("tuer_"):
            n = b.id.split("_")[1]
            szene.clip(f"schloss_{n}_auf", [(f"schloss_{n}", 0.0, 90.0)], 0.8)
            szene.clip(f"tuer_{n}_auf", [(b.id, 0.0, 110.0)], 1.6)
            clips += [{"id": f"schloss_{n}_auf", "label": f"Drehverschluss {n} öffnen", "kind": "custom"},
                      {"id": f"tuer_{n}_auf", "label": f"Tür {n} öffnen", "kind": "door"}]
    return clips


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--abteile", type=int, default=3)
    ap.add_argument("--breite", type=float, default=300.0)
    ap.add_argument("--unterbau", default="sitzbank", choices=["sitzbank", "fuesse", "sockel"])
    ap.add_argument("--korpus", default="7035")
    ap.add_argument("--tuer", default="7035")
    ap.add_argument("--aus", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "ausgabe"))
    ap.add_argument("--render", action="store_true")
    ap.add_argument("--ohne-kollision", action="store_true")
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else None)   # auch: blender -b -P … -- …
    sp = Spind(a.abteile, a.breite, a.unterbau)
    sp.bauen(a.korpus, a.tuer)
    name = f"ba26_{a.abteile}x{int(a.breite)}_{a.unterbau}"
    clips = clips_anlegen()
    tiefe = 800.0 if a.unterbau == "sitzbank" else T + 16.1          # Drehverschluss-Rosette steht 16,1 vor KV
    soll = {"breite": sp.B, "tiefe": tiefe, "hoehe": sp.ku + (1752.85 if sp.n > 1 else 1751.0)}
    bericht = pruefung.alles(soll, erlaubt=["schloss", "scharnier"], kollision=not a.ohne_kollision)
    os.makedirs(a.aus, exist_ok=True)
    export.glb(os.path.join(a.aus, name + ".glb"))
    export.modell_json(os.path.join(a.aus, name + ".modell.json"),
                       {"name": "Kleiderspind BA26", "abteile": a.abteile, "abteilbreite": a.breite,
                        "unterbau": a.unterbau, "korpus_ral": a.korpus, "tuer_ral": a.tuer, "quelle": Q}, clips)
    with open(os.path.join(a.aus, name + ".pruefung.json"), "w", encoding="utf-8") as f:
        json.dump(bericht, f, ensure_ascii=False, indent=1)
    print("PRUEFUNG", json.dumps({k: v for k, v in bericht.items() if k != "netz"}, ensure_ascii=False)[:3000])
    print("NETZ", json.dumps(bericht["netz"], ensure_ascii=False)[:1500])
    if a.render:
        render.einrichten((1000, 1300), 48)
        szene.finde("schloss_1").setzen(90.0)
        szene.finde("tuer_1").setzen(100.0)
        geo.welt_aktualisieren()
        render.ansicht(os.path.join(a.aus, name + "_offen.png"), -30, 12)
        szene.grundstellung()
        render.ansicht(os.path.join(a.aus, name + "_zu.png"), 15, 8)


if __name__ == "__main__":
    main()
