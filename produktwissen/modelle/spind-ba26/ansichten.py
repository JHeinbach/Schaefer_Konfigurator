"""Inhalt: Renderserie Kleiderspind BA26 aus verschiedenen Perspektiven (Katalog-, Detail- und Funktionsansichten).

Aufruf:  python ansichten.py [--abteile 3] [--breite 300] [--unterbau sitzbank] [--korpus 7035] [--tuer 7035]
                             [--aus <ordner>] [--breite-px 1600] [--hoehe-px 2000] [--proben 128] [--gpu] [--nur <name,…>]
Läuft mit dem Blender-Python-Modul (pip install bpy==4.5.4, Python 3.11) unter Windows, macOS und Linux.
Speichert zusätzlich das Modell als .blend (zum Weiterarbeiten in Blender) und als .glb.
"""
import argparse
import os
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HIER, ".."))
import importlib.util  # noqa: E402

import bpy  # noqa: E402

from kern import export, geo, render, szene  # noqa: E402

spec = importlib.util.spec_from_file_location("ba26_generator", os.path.join(HIER, "generator.py"))
gen = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gen)

# name: (azimut, höhe, brennweite, zustand, ziel_mm oder None, abstand_mm oder None)
#   zustand: "zu" | "auf1" (Abteil 1: Drehverschluss 90°, Tür 100°) | "alle_auf" | "schloss" (nur Drehverschluss 90°)
ANSICHTEN = {
    "01_front": (0, 4, 60, "zu", None, None),
    "02_schraeg_links": (-35, 12, 50, "zu", None, None),
    "03_schraeg_rechts": (35, 12, 50, "zu", None, None),
    "04_seite": (90, 3, 60, "zu", None, None),
    "05_rueckseite": (160, 10, 50, "zu", None, None),
    "06_von_oben": (-25, 55, 50, "zu", None, None),
    "07_abteil1_offen": (-30, 12, 50, "auf1", None, None),
    "08_alle_offen": (20, 14, 45, "alle_auf", None, None),
    "09_innenraum": (-8, 6, 50, "auf1", "innen", 1500),
    "10_detail_schloss": (-25, 8, 85, "zu", "schloss", 380),
    "11_detail_schloss_offen": (-25, 8, 85, "schloss", "schloss", 380),
    "12_detail_tuer_unten": (-30, 22, 85, "auf1", "zapfen", 520),
    "13_detail_lochung": (-12, 6, 85, "zu", "lochung", 520),
    "14_detail_sitzbank": (-45, 20, 60, "zu", "sitzbank", 1300),
}


def zustand(sp, z):
    szene.grundstellung()
    for i in range(sp.n):
        if z == "alle_auf" or (z == "auf1" and i == 0):
            szene.finde(f"schloss_{i + 1}").setzen(90.0)
            szene.finde(f"tuer_{i + 1}").setzen(100.0)
        elif z == "schloss" and i == 0:
            szene.finde(f"schloss_{i + 1}").setzen(90.0)
    geo.welt_aktualisieren()


def ziel(sp, name):
    xl, _ = sp.tuer_x(0)
    return {
        "innen": (sp.xc(0), 0.0, sp.z(950.0)),
        "schloss": (sp.schloss_x(0), -250.0, sp.z(gen.SCHLOSS_Z)),
        "zapfen": (sp.scharnier_x(0), -245.0, sp.z(70.0)),
        "lochung": (sp.xc(0), -250.0, sp.z(1560.0)),
        "sitzbank": (sp.B / 2 - 150.0, -400.0, 300.0),
    }[name]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--abteile", type=int, default=3)
    ap.add_argument("--breite", type=float, default=300.0)
    ap.add_argument("--unterbau", default="sitzbank", choices=["sitzbank", "fuesse", "sockel"])
    ap.add_argument("--korpus", default="7035")
    ap.add_argument("--tuer", default="7035")
    ap.add_argument("--muster", default="s", choices=["s", "glatt", "lochstreifen"])
    ap.add_argument("--aus", default=os.path.join(HIER, "ausgabe", "ansichten"))
    ap.add_argument("--breite-px", type=int, default=1600)
    ap.add_argument("--hoehe-px", type=int, default=2000)
    ap.add_argument("--proben", type=int, default=128)
    ap.add_argument("--gpu", action="store_true")
    ap.add_argument("--nur", default="")
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else None)   # auch: blender -b -P … -- …
    sp = gen.Spind(a.abteile, a.breite, a.unterbau, a.muster)
    sp.bauen(a.korpus, a.tuer)
    name = f"ba26_{a.abteile}x{int(a.breite)}_{a.unterbau}_{a.muster}_{a.korpus}_{a.tuer}"
    os.makedirs(a.aus, exist_ok=True)
    clips = gen.clips_anlegen()
    export.glb(os.path.join(a.aus, name + ".glb"))
    export.modell_json(os.path.join(a.aus, name + ".modell.json"), {"name": "Kleiderspind BA26", "quelle": gen.Q},
                       clips)
    render.einrichten((a.breite_px, a.hoehe_px), a.proben, gpu=a.gpu)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(a.aus, name + ".blend"))
    auswahl = [n for n in a.nur.split(",") if n] or list(ANSICHTEN)
    for n in auswahl:
        az, hoehe, bw, zst, zl, abst = ANSICHTEN[n]
        zustand(sp, zst)
        datei = os.path.join(a.aus, f"{name}_{n}.png")
        render.ansicht(datei, az, hoehe, bw, ziel=ziel(sp, zl) if zl else None, abstand=abst)
        print("fertig:", datei, flush=True)
    szene.grundstellung()


if __name__ == "__main__":
    main()
