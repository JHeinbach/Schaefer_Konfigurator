"""Inhalt: Renderserie BA26 sichtbar in der Blender-Oberfläche (man sieht Modellaufbau und jedes Bild beim Entstehen).

Wie ansichten.py, aber mit Fenster statt Hintergrundmodus und für mehrere Spinde nacheinander:
  blender --factory-startup --python ansichten_gui.py -- --spinde "3 300 sitzbank s 7035 7035;2 400 sockel glatt 7035 5010"
          [--aus <ordner>] [--breite-px 2400] [--hoehe-px 3000] [--proben 512] [--gpu] [--nur <name,…>] [--offen-lassen]
Spind = "abteile breite unterbau muster korpus tuer". Blender beendet sich am Ende selbst (außer mit --offen-lassen).
Fortschritt zusätzlich in <aus>/gui_log.txt.
"""
import argparse
import importlib.util
import os
import sys
import time

import bpy

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HIER, ".."))
from kern import render, szene  # noqa: E402

_spec = importlib.util.spec_from_file_location("ba26_ansichten", os.path.join(HIER, "ansichten.py"))
ans = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ans)
gen = ans.gen


def _neu_ohne_neustart():
    """Wie szene.neu(), aber ohne read_factory_settings (das würde die laufende Oberfläche zurücksetzen)."""
    for sammlung in (bpy.data.objects, bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.cameras,
                     bpy.data.lights, bpy.data.collections, bpy.data.actions, bpy.data.node_groups, bpy.data.images,
                     bpy.data.worlds):
        for d in list(sammlung):
            if d.name != "Render Result":
                sammlung.remove(d)
    sc = bpy.context.scene
    sc.unit_settings.system = "METRIC"
    sc.unit_settings.scale_length = 1.0
    sc.render.fps = szene.BILDER_JE_SEKUNDE
    sc.frame_start = 0
    szene._ZUSTAND.update({"wurzel": None, "bewegungen": [], "anzeigen": [], "abhaengig": {}, "bedingungen": []})
    return sc


szene.neu = _neu_ohne_neustart


def argumente():
    ap = argparse.ArgumentParser()
    ap.add_argument("--spinde", default="3 300 sitzbank s 7035 7035")
    ap.add_argument("--aus", default=os.path.join(HIER, "ausgabe", "ansichten"))
    ap.add_argument("--breite-px", type=int, default=1600)
    ap.add_argument("--hoehe-px", type=int, default=2000)
    ap.add_argument("--proben", type=int, default=128)
    ap.add_argument("--gpu", action="store_true")
    ap.add_argument("--nur", default="")
    ap.add_argument("--offen-lassen", action="store_true")
    return ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])


A = argumente()
os.makedirs(A.aus, exist_ok=True)
LOG = os.path.join(A.aus, "gui_log.txt")
AUFTRAEGE = []                     # (spind_text, ansicht) in Reihenfolge
for t in [s.strip() for s in A.spinde.split(";") if s.strip()]:
    for n in [n for n in A.nur.split(",") if n] or list(ans.ANSICHTEN):
        AUFTRAEGE.append((t, n))
LAGE = {"sp": None, "spind": None, "name": None, "datei": None, "laeuft": False, "fertig": False, "t0": 0.0}


def log(text):
    zeile = time.strftime("%H:%M:%S ") + text
    print(zeile, flush=True)
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(zeile + "\n")


def _fenster():
    win = bpy.context.window_manager.windows[0]
    area = max(win.screen.areas, key=lambda a: a.width * a.height)
    return win, area


def _ansicht_3d_zeigen():
    """Größten Bereich als 3D-Ansicht mit Materialvorschau auf das Modell richten."""
    win, area = _fenster()
    area.type = "VIEW_3D"
    for sp in area.spaces:
        if sp.type == "VIEW_3D":
            sp.shading.type = "MATERIAL"
            sp.overlay.show_overlays = False
    region = next(r for r in area.regions if r.type == "WINDOW")
    with bpy.context.temp_override(window=win, area=area, region=region):
        bpy.ops.view3d.view_all(center=False)


def spind_bauen(text):
    p = text.split()
    abteile, breite, unterbau, muster, korpus, tuer = int(p[0]), float(p[1]), p[2], p[3], p[4], p[5]
    log(f"Baue Spind {text}")
    sp = gen.Spind(abteile, breite, unterbau, muster)
    sp.bauen(korpus, tuer)
    name = f"ba26_{abteile}x{int(breite)}_{unterbau}_{muster}_{korpus}_{tuer}"
    clips = gen.clips_anlegen()
    ans.export.glb(os.path.join(A.aus, name + ".glb"))
    ans.export.modell_json(os.path.join(A.aus, name + ".modell.json"), {"name": "Kleiderspind BA26", "quelle": gen.Q},
                           clips)
    render.einrichten((A.breite_px, A.hoehe_px), A.proben, gpu=A.gpu)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(A.aus, name + ".blend"), copy=True)
    _ansicht_3d_zeigen()
    LAGE.update(sp=sp, spind=text, name=name)


def _fertig_handler(*_):
    LAGE["fertig"] = True


def schritt():
    """Timer: startet das nächste Bild, sobald das vorige fertig ist. Rückgabe = Sekunden bis zum nächsten Aufruf."""
    try:
        if LAGE["laeuft"]:
            if not LAGE["fertig"]:
                return 1.0
            datei = LAGE["datei"]
            if not os.path.exists(datei):                # Sicherheitsnetz, falls write_still nicht gegriffen hat
                bpy.data.images["Render Result"].save_render(datei)
            log(f"fertig: {datei} ({time.time() - LAGE['t0']:.0f} s)")
            LAGE.update(laeuft=False, fertig=False)
        if not AUFTRAEGE:
            log("ALLE FERTIG")
            if not A.offen_lassen:
                bpy.ops.wm.quit_blender()
            return None
        text, n = AUFTRAEGE[0]
        if text != LAGE["spind"]:
            spind_bauen(text)
            return 2.0                                    # Oberfläche kurz das neue Modell zeigen lassen
        AUFTRAEGE.pop(0)
        az, hoehe, bw, zst, zl, abst = ans.ANSICHTEN[n]
        ans.zustand(LAGE["sp"], zst)
        datei = os.path.join(A.aus, f"{LAGE['name']}_{n}.png")
        render.ansicht(datei, az, hoehe, bw, ziel=ans.ziel(LAGE["sp"], zl) if zl else None, abstand=abst,
                       rendern=False)
        LAGE.update(datei=datei, laeuft=True, fertig=False, t0=time.time())
        log(f"rendere {n}")
        win, area = _fenster()
        with bpy.context.temp_override(window=win, area=area):
            bpy.ops.render.render("INVOKE_DEFAULT", write_still=True)
        return 1.0
    except Exception as e:  # noqa: BLE001 – Fehler sichtbar protokollieren, Serie nicht stumm abbrechen
        import traceback
        log("Error: " + repr(e) + "\n" + traceback.format_exc())
        return None


bpy.context.preferences.view.render_display_type = "WINDOW"
bpy.app.handlers.render_complete.append(_fertig_handler)
bpy.app.handlers.render_cancel.append(_fertig_handler)
log(f"Start: {len(AUFTRAEGE)} Bilder, {A.breite_px}x{A.hoehe_px}, {A.proben} Samples")
bpy.app.timers.register(schritt, first_interval=2.0, persistent=True)
