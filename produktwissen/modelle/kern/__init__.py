"""Inhalt: Gemeinsamer 3D-Kern für alle SCHÄFER-Produktmodelle der Wissensdatenbank (Blender 4.5, Python).

Einbinden in einem Generator-Skript, das mit
  Mac:   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python <skript.py> -- <argumente>
  Linux: ~/.venv-pw/bin/python <skript.py> <argumente>   (Blender 4.5.4 als Modul `bpy`)
läuft:

    import sys, os
    PW = os.environ.get("PRODUKTWISSEN") or os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    sys.path.insert(0, os.path.join(PW, "modelle"))
    from kern import geo, lochung, blech, beschlaege, material, szene, export, render, pruefung

Grundregeln (Modellvertrag `_SCHAEFER_3D_KIT/CONTRACT.md`):
- Eingaben immer in Millimetern, Blender-Einheit = Meter (geo.S = 0,001).
- Blender: Z oben, Vorderseite −Y, Breite X, Tiefe +Y nach hinten. Der glTF-Export rechnet in Y oben / vorne +Z um.
- Ursprung jedes Produkts: Boden unter der Mitte der Grundfläche.
- Ein Bewegungsknoten je Bewegung (Tür, Schublade, Schloss, Hub); Drehpunkt = Ursprung des Knotens.
- Jedes Teil trägt Extras: component_id, component_name, verification_level (A–D), source_reference, material, part_group.
"""

KERN_VERSION = "1.0.0"

import bpy  # noqa: F401  – lädt Blender zuerst, damit `bmesh` auch beim Betrieb als Python-Modul (bpy-Wheel) verfügbar ist
