# Inhalt: Statische Geometrieprüfung und Blender-Abnahme der gespeicherten Stadtbausteine.
"""In Blender als --python pruefen.py ausführen, ohne Blender mit Python und --statisch."""

import math
import re
import runpy
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
MASSE = {
    "mfh_1": (30, 14), "mfh_2": (36, 14), "mfh_3": (24, 16), "mfh_4": (42, 14), "mfh_5": (20, 14),
    "reihenhaus_zeile": (40, 12), "supermarkt": (60, 35), "tankstelle": (30, 20), "kirche": (30, 18),
    "hotel": (30, 20), "kita": (25, 18), "feuerwehr": (40, 25), "rathaus": (40, 25), "bahnhof": (60, 15),
}
GESCHOSSE = {"mfh_1": 5, "mfh_2": 6, "mfh_3": 4, "mfh_4": 6, "mfh_5": 3, "hotel": 8}
LIMIT = 20_000


def fordern(bedingung, text):
    if not bedingung:
        raise ValueError(text)


def pruefe_masse(name, achsen):
    minima, maxima = zip(*achsen, strict=True)
    masse = tuple(maxi-mini for mini, maxi in achsen)
    for achse, ist, soll in zip("XY", masse[:2], MASSE[name], strict=True):
        fordern(abs(ist-soll) <= soll*.20, f"{name}: {achse} {ist:.2f} m, Soll {soll} m ±20 %")
    fordern(abs(minima[2]) <= .01, f"{name}: Boden liegt bei Z {minima[2]:.3f} m")
    fordern(all(abs((mi+ma)/2) <= .05 for mi, ma in zip(minima[:2], maxima[:2], strict=True)),
            f"{name}: Grundriss liegt nicht mittig am Ursprung")
    if name == "kirche":
        fordern(abs(maxima[2]-40) <= .06, f"Kirche: Turm hat {maxima[2]:.2f} m statt 40 m")
    return masse


def melde(name, masse, dreiecke):
    print(f"{name:18s} {masse[0]:6.2f} × {masse[1]:6.2f} × {masse[2]:5.2f} m"
          f"    {dreiecke:5d} Dreiecke")


def flaecheninhalt(punkte):
    normal = [0.0, 0.0, 0.0]
    for a, b in zip(punkte, punkte[1:] + punkte[:1], strict=True):
        for i in range(3):
            j, k = (i+1) % 3, (i+2) % 3
            normal[i] += (a[j]-b[j])*(a[k]+b[k])
    return math.hypot(*normal)/2


def zeigt_nach_vorn(punkte):
    # Eine Vorderseite liegt in der XZ-Ebene und hat ihre Normale nach -Y.
    return max(p[1] for p in punkte)-min(p[1] for p in punkte) < 1e-6 and sum(
        a[0]*b[2]-b[0]*a[2]
        for a, b in zip(punkte, punkte[1:] + punkte[:1], strict=True)
    ) > 0


def pruefe_statisch():
    modul = runpy.run_path(str(HERE / "stadt2.py"))
    bauten = modul["baue_modelle"]()
    materialien = (set(modul["PALETTE"]) | set(modul["STEIN"]) | set(modul["FENSTER"])
                  | {"holzlattung", "rolltor", "rotes_tor"})
    fordern(set(bauten) == set(MASSE), "Sammlungsnamen im Generator stimmen nicht")
    galerie = [name for reihe in modul["REIHEN"] for name in reihe]
    fordern(sorted(galerie) == sorted(MASSE), "Die Galerie muss jede Sammlung einmal zeigen")
    fuer_front = {"glas_tuer", "kirchentuer", "glas_laden", "rotes_tor"}
    for name, bau in bauten.items():
        masse = pruefe_masse(name, bau.grenzen())
        if name in GESCHOSSE:
            fordern(bau.geschosse == GESCHOSSE[name], f"{name}: Geschosszahl stimmt nicht")
        total = 0
        for netz in (bau.koerper, bau.dekor, bau.fassade):
            fordern(all(math.isfinite(zahl) for p in netz.punkte for zahl in p),
                    f"{name}: Punktkoordinaten müssen endlich sein")
            for face, material, uv in zip(netz.polygone, netz.material, netz.uv, strict=True):
                fordern(material in materialien, f"{name}: unbekanntes Material {material}")
                fordern(len(face) >= 3 and len(set(face)) == len(face)
                        and min(face) >= 0 and max(face) < len(netz.punkte),
                        f"{name}: ungültige Indizes in einer Fläche")
                fordern(flaecheninhalt([netz.punkte[i] for i in face]) > 1e-8,
                        f"{name}: Fläche ohne Ausdehnung")
                fordern(uv is None or len(face) == len(uv), f"{name}: falsche Zahl an UV-Punkten")
            total += netz.dreiecke()
        for _, _, _, material in bau.schilder:
            fordern(material in materialien, f"{name}: unbekanntes Schriftmaterial {material}")
        fordern(any(mat in fuer_front and zeigt_nach_vorn([bau.fassade.punkte[i] for i in face])
                    for face, mat in zip(bau.fassade.polygone, bau.fassade.material, strict=True)),
                f"{name}: kein Eingang, Tor oder Schaufenster auf der Vorderseite")
        fordern(total <= LIMIT, f"{name}: {total} Dreiecke liegen schon vor Bevel und Schrift über dem Limit")
        melde(name, masse, total)
    print("BESTANDEN: 14 Generatoren statisch geprüft, Dreiecke vor Bevel und Blender-Schrift.")


def pruefe_sammlung(sammlung, depsgraph):
    name = sammlung.name
    fordern(sammlung.instance_offset.length < .001, f"{name}: Sammlungsursprung verschoben")
    if name in GESCHOSSE:
        fordern(sammlung.get("geschosse") == GESCHOSSE[name], f"{name}: Geschosszahl fehlt oder weicht ab")
    fordern(not sammlung.children, f"{name}: unerwartete Unter-Sammlungen")
    fordern(2 <= len(sammlung.objects) <= 4, f"{name}: unerwartete Zahl an Objekten")
    positionen = []
    dreiecke = 0
    for obj in sammlung.objects:
        fordern(obj.type == "MESH" and re.fullmatch(r"[a-z0-9_]+", obj.name) and obj.name.startswith(name+"_"),
                f"{name}: unerwartetes Objekt {obj.name} ({obj.type})")
        fordern(list(obj.users_collection) == [sammlung], f"{obj.name}: weitere Sammlungszuordnung")
        geo = obj.evaluated_get(depsgraph)
        mesh = geo.to_mesh()
        try:
            matrix = geo.matrix_world
            positionen.extend(matrix @ v.co for v in mesh.vertices)
            mesh.calc_loop_triangles()
            dreiecke += len(mesh.loop_triangles)
        finally:
            geo.to_mesh_clear()
    fordern(positionen and dreiecke > 0, f"{name}: keine auswertbare Geometrie")
    grenzen = [(min(p[i] for p in positionen), max(p[i] for p in positionen)) for i in range(3)]
    masse = pruefe_masse(name, grenzen)
    fordern(dreiecke <= LIMIT, f"{name}: {dreiecke} Dreiecke, höchstens {LIMIT} zulässig")
    melde(name, masse, dreiecke)


def pruefe_instanzierung(bpy, pfad):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(str(pfad), link=False) as (quelle, ziel):
        fordern(set(quelle.collections) == set(MASSE), "Bibliothek enthält andere Sammlungsnamen")
        ziel.collections = list(MASSE)
    scene = bpy.context.scene
    soll_orte = {}
    for i, col in enumerate(ziel.collections):
        fordern(col is not None, "Eine Sammlung konnte nicht angehängt werden")
        obj = bpy.data.objects.new("test_" + col.name, None)
        obj.instance_type = "COLLECTION"
        obj.instance_collection = col
        obj.location = (80*i, -30, 2)
        scene.collection.objects.link(obj)
        soll_orte[col.name+"_baukoerper"] = tuple(obj.location)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ist_orte = {inst.object.original.name: tuple(inst.matrix_world.translation)
                for inst in dg.object_instances if inst.is_instance
                and inst.object.original.name in soll_orte}
    fordern(ist_orte == soll_orte, "Mindestens eine Sammlung lässt sich nicht am gewählten Ort instanzieren")
    print("Append & Instanzen: alle 14 Sammlungen an übersetzten Positionen ausgewertet.")


def pruefe_blender():
    import bpy

    pfad = HERE / "stadt2.blend"
    bpy.ops.wm.open_mainfile(filepath=str(pfad))
    scene = bpy.context.scene
    fordern(set(scene.collection.children.keys()) == set(MASSE), "Unerwartete Sammlungen in der Szene")
    fordern(len(scene.collection.objects) == 0, "Objekte außerhalb der Sammlungen")
    fordern(not bpy.data.lights and not bpy.data.cameras and scene.world is None,
            "Bibliothek enthält Renderbeleuchtung, Kamera oder Welt")
    fordern(scene.unit_settings.system == "METRIC" and scene.unit_settings.scale_length == 1,
            "Einheit ist kein Meter")
    for mat in bpy.data.materials:
        fordern(mat.use_nodes and any(n.type == "BSDF_PRINCIPLED" for n in mat.node_tree.nodes),
                f"{mat.name}: kein Principled BSDF")
        fordern(mat.name.startswith("stadt2_") and not re.search(r"\.\d+$", mat.name),
                f"{mat.name}: ungeteilte oder fremde Material-Kopie")
    for bild in bpy.data.images:
        fordern(not bild.filepath or bild.packed_file or bild.packed_files,
                f"{bild.name}: nicht gepackte Textur")
    for ebene in bpy.context.view_layer.layer_collection.children:
        ebene.exclude = False
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    for name in MASSE:
        pruefe_sammlung(scene.collection.children[name], dg)
    for name in ("galerie", *MASSE):
        bild = bpy.data.images.load(str(HERE / "vorschau" / (name+".png")), check_existing=False)
        fordern(tuple(bild.size) == (1600, 1000), f"{name}: Vorschau fehlt oder misst nicht 1600 × 1000 px")
        bpy.data.images.remove(bild)
    pruefe_instanzierung(bpy, pfad)
    print("BESTANDEN: alle Sammlungen, 15 PNGs, Maße und ausgewertete Dreiecke geprüft.")


if __name__ == "__main__":
    if "--statisch" in sys.argv:
        pruefe_statisch()
    else:
        pruefe_blender()

