"""Inhalt: Selbsttest der Lochbleche – Rundloch versetzt, Wabe (Reihen/Spalten), Ausschnitt; prüft Wasserdichtheit,
Lochanzahl, Euler-Charakteristik (Geschlecht = Löcher) und Laufzeit. Start: ~/.venv-pw/bin/python tests/test_lochung.py"""
import os, sys, time, math
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
import bpy, bmesh
from kern import geo, lochung

def pruefe(name, aussen, felder, ausschnitte=(), dicke=1.5):
    t = time.time()
    bm = bmesh.new()
    info = lochung.lochblech(bm, aussen, felder, dicke, "XZ", 0.0, ausschnitte=ausschnitte)
    offen = sum(1 for e in bm.edges if not e.is_manifold)
    V, E, F = len(bm.verts), len(bm.edges), len(bm.faces)
    # Körper mit g Durchgangslöchern: V − E + F = 2 − 2g
    g = (2 - (V - E + F)) / 2
    soll = info["loecher_gesamt"] + len(ausschnitte)
    falsch = sum(1 for f in bm.faces if f.calc_area() < 1e-14)
    bm.free()
    ok = offen == 0 and abs(g - soll) < 1e-9
    print(f"{'OK ' if ok else 'FEHLER'} {name}: Löcher {info['loecher_gesamt']}+{len(ausschnitte)}, Geschlecht {g:.0f}, "
          f"offene Kanten {offen}, Flächen {F}, Nullflächen {falsch}, {time.time()-t:.1f} s")
    for f in info["felder"]:
        print("     ", {k: f[k] for k in ("name", "anzahl", "breite", "hoehe", "offen_anteil")})
    return ok

alles = True
tuer = geo.rechteck_ecken(0, 0, 600, 1800)
schloss = [geo.verschieben2d(geo.rechteck(22, 40), 560, 1000)]
# 1) Rundloch 60° versetzt im Rechteckraster (klassisch)
f1 = lochung.feld_in_bereich(40, 60, 520, 1740, 8, 7, {"form": "rund", "d": 5}, versetzt=True, name="RV5")
alles &= pruefe("Rundloch d5 versetzt", tuer, [f1], schloss)
# 2) Wabe regelmäßig, Reihen waagerecht: SW 6, Steg 1,2 -> px 7,2, py = px·√3/2
px = 7.2; py = px * math.sqrt(3) / 2
f2 = lochung.wabenfeld_in_bereich(40, 60, 520, 1740, px, py, {"form": "sechseck", "sw": 6.0, "spitze_oben": True},
                                  name="WABE")
alles &= pruefe("Wabe SW6 Reihen", tuer, [f2], schloss)
# 3) Wabe in Spalten, 'gleich' lange Reihen, plus zweites Rundlochfeld
f3 = lochung.wabenfeld_in_bereich(40, 60, 520, 900, px, py, {"form": "sechseck", "sw": 6.0, "spitze_oben": False},
                                  ungerade="gleich", ausrichtung="spalten", name="WABE_S")
f4 = lochung.feld_in_bereich(40, 960, 520, 1740, 10, 10, {"form": "rund", "d": 6}, name="R6")
alles &= pruefe("Wabe Spalten + Rundloch", tuer, [f3, f4], schloss)
print("GESAMT", "OK" if alles else "FEHLER")
sys.exit(0 if alles else 1)
