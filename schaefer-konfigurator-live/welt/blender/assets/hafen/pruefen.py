# Inhalt: Geometrie, Maßstab, Instanzen, Bilddateien und Integrationsvertrag des Binnenhafens prüfen.
"""Headless mit --python-exit-code 1 --python pruefen.py starten. Öffnet hafen.blend selbst."""
from pathlib import Path
import struct
import sys

import bpy
from mathutils import Matrix, Vector

ORDNER = Path(__file__).resolve().parent
NAMEN = ("hafen_kai", "binnenschiff", "coilschiff")
ANSICHTEN = ("hafen_kai", "containerbruecken", "rack_ip54", "binnenschiff", "coilschiff", "lagerhalle_aufschnitt")


def fordere(ok, meldung):
    if not ok:
        raise AssertionError(meldung)


def nahe(ist, soll, toleranz, name):
    fordere(abs(ist-soll) <= toleranz, f"{name}: erwartet {soll} ± {toleranz}, gemessen {ist:.4f}")


def teile(col, prefix):
    return [o for o in col.all_objects if o.name.startswith(prefix)]


def referenzen(col, prefix, quelle):
    objekte = teile(col, prefix)
    fordere(objekte and all(o.instance_type == "COLLECTION" and o.instance_collection and
                            o.instance_collection.name == quelle for o in objekte),
            f"{col.name}: Instanzen von {quelle} fehlen bei {prefix}")
    return objekte


def ecken(obj, matrix):
    return [matrix @ Vector(p) for p in obj.bound_box]


def grenzen(punkte):
    a = Vector(tuple(min(p[i] for p in punkte) for i in range(3)))
    b = Vector(tuple(max(p[i] for p in punkte) for i in range(3)))
    return a, b


def statistik(col, graph):
    gesehen, quellen, punkte = set(), {}, []
    anzahl = 0
    for original in col.all_objects:
        ob = original.evaluated_get(graph)
        if ob.type == "EMPTY" and ob.instance_type == "COLLECTION":
            quelle = ob.instance_collection
            if quelle not in quellen:
                pts = []
                for teil in quelle.all_objects:
                    if teil.type in ("FONT", "MESH", "CURVE"):
                        aktiv = teil.evaluated_get(graph)
                        pts.extend(ecken(aktiv, aktiv.matrix_world))
                fordere(pts, f"Leere Quellsammlung: {quelle.name}")
                quellen[quelle] = grenzen(pts)
            lo, hi = quellen[quelle]
            matrix = ob.matrix_world @ Matrix.Translation(-quelle.instance_offset)
            punkte.extend(matrix @ Vector((x, y, z)) for x in (lo.x, hi.x)
                          for y in (lo.y, hi.y) for z in (lo.z, hi.z))
        elif ob.type in ("FONT", "MESH", "CURVE"):
            punkte.extend(ecken(ob, ob.matrix_world))
            key = original.data.as_pointer()
            if key not in gesehen:
                mesh = ob.to_mesh()
                mesh.calc_loop_triangles()
                anzahl += len(mesh.loop_triangles)
                ob.to_mesh_clear()
                gesehen.add(key)
    lo, hi = grenzen(punkte)
    fordere(anzahl <= 300_000, f"{col.name}: {anzahl} eigene Dreiecke überschreiten SPEC.md")
    print(f"[Hafen] {col.name}: Maße {tuple(round(v, 2) for v in hi-lo)} m, "
          f"Z {lo.z:.2f} bis {hi.z:.2f}, {anzahl:,} eigene Dreiecke "
          "(geteilte Meshdaten einmal, Sammlungsinstanzen ausgenommen).")
    return lo, hi


def pruefe_kai(kai, lo, hi):
    nahe(lo.x, -160, .10, "westliche Kaigrenze")
    nahe(hi.x, 160, .10, "östliche Kaigrenze")
    nahe(hi.y, 90, .10, "landseitige Grenze")
    nahe(lo.y, -35, .65, "Ausladung auf der Wasserseite")
    nahe(hi.z, 50, 1.5, "Portalhöhe")
    platte = kai.objects["kaiplatte_320x90"]
    a, b = grenzen(ecken(platte, platte.matrix_world))
    for ist, soll in zip((a.x, b.x, a.y, b.y, b.z), (-160, 160, 0, 90, 0)):
        nahe(ist, soll, .01, "Kaikante / Belag")
    fordere(len(teile(kai, "containertragwagen_")) == 6, "Sechs Tragwagen erwartet")
    fordere(len(teile(kai, "kranschiene")) == 2, "Zwei Kranschienen erwartet")
    for prefix in ("fender", "poller", "lichtmast", "lagerregal", "mobilkran_", "lkw_spur", "bahngleis"):
        fordere(teile(kai, prefix), f"Fehlender Bestandteil: {prefix}")
    for ob in teile(kai, "kaileiter"):
        a, _ = grenzen(ecken(ob, ob.matrix_world))
        nahe(a.z, -2.5, .06, "Leiterende")
    fordere(len(teile(kai, "kaileiter")) >= 4, "Kaileitern fehlen")
    for nr in ("01", "02"):
        basis = kai.objects[f"kran_{nr}_portal"]
        boom = kai.objects[f"kran_{nr}_ausleger"]
        katze = kai.objects[f"kran_{nr}_laufkatze"]
        fordere(boom.parent == basis and katze.parent == boom, "Kranhierarchie fehlerhaft")
        nahe(boom.matrix_world.translation.y, 3.2, .02, "Auslegerdrehpunkt")
        geo = kai.objects[f"kran_{nr}_ausleger_fachwerk"]
        a, _ = grenzen(ecken(geo, geo.matrix_world))
        nahe(a.y, -35, .65, "Auslegerspitze")
        fordere(katze.children and katze.matrix_world.translation.y < 0, "Laufkatze ohne Hubwerk")
    dach = kai.objects["dach_lagerhalle"]
    fordere(dach.type == "EMPTY" and dach.get("abnehmbar") and dach.children, "Abnehmbares Dach fehlt")
    fordere(all(ob in dach.children_recursive for ob in teile(kai, "shedfelder")), "Dachteile prüfen")
    a, b = grenzen([v for ob in dach.children_recursive for v in ecken(ob, ob.matrix_world)])
    nahe(b.x-a.x, 80, .23, "Hallendachbreite")
    nahe(b.y-a.y, 40, .23, "Hallendachtiefe")
    fordere(len(referenzen(kai, "lager_ibc", "ibc")) >= 40, "IBC-Regale unbestückt")
    fordere(len(referenzen(kai, "freilager_coil", "coil")) >= 20, "Coilfreilager unbestückt")
    schrank = kai.objects["kranschrank"]
    a, b = grenzen([v for ob in schrank.children for v in ecken(ob, ob.matrix_world)])
    for ist, soll in zip(b-a, (.8, .6, 2.0)):
        nahe(ist, soll, .003, "IP54-Außenmaß")
    fordere(kai.objects.get("rack_ip54") is not None, "Hotspot-Ziel fehlt")
    fordere(len(teile(kai, "container_20ft")) > 5 and len(teile(kai, "container_40ft")) > 5,
            "Beide ISO-Containergrößen erwartet")
    weisse = [ob for ob in teile(kai, "container_") if "_weiss" in ob.name]
    fordere(len(weisse) >= 3 and all(any(slot.material and slot.material.name == "hafen_zeichen"
                                         for slot in o.material_slots) for o in weisse),
            "Weiße Container mit SCHÄFER-Zeichen fehlen")


def pruefe_schiff(col, lo, hi, laenge, breite):
    fordere(col.instance_offset.length < .001, "Schiffsursprung muss auf der Wasserlinie liegen")
    nahe(hi.x-lo.x, laenge, .35, col.name + " Länge")
    nahe(hi.y-lo.y, breite, .30, col.name + " Breite")
    nahe(lo.z, -3, .02, col.name + " Kiel")
    rumpf = teile(col, "schiffsrumpf_spanten")[0]
    fordere(rumpf.location.length < .001, "Rumpf verschoben")
    pts = [v.co for v in rumpf.data.vertices]
    bug = max(abs(v.y) for v in pts if v.x < -laenge*.495)
    heck = max(abs(v.y) for v in pts if v.x > laenge*.495)
    fordere(bug < heck*.3, "Bug muss zu -X weisen")
    aufbau = teile(col, "steuerhaus_achtern")[0]
    fordere(all(v.co.x > 0 for v in aufbau.data.vertices if v.co.z > 6), "Steuerhaus muss achtern stehen")
    if col.name == "binnenschiff":
        container = teile(col, "container_")
        ebenen = sorted({round(o.location.z, 3) for o in container})
        fordere(len(ebenen) == 3 and len(container) >= 60, "Drei volle Containerlagen erwartet")
        for unten, oben in zip(ebenen, ebenen[1:]):
            nahe(oben-unten, 2.591, .003, "ISO-Stapelhöhe")
    else:
        fordere(len(referenzen(col, "schiffsladung_coil", "coil")) >= 30, "Offene Coilladung fehlt")


def pruefe_szene():
    scene = bpy.context.scene
    fordere(scene.unit_settings.system == "METRIC" and scene.unit_settings.scale_length == 1,
            "Maßstab weder metrisch noch 1:1")
    fordere(set(scene.collection.children.keys()) == set(NAMEN), "Unerwartete Szenensammlungen")
    fordere(not scene.collection.objects and scene.camera is None and scene.world is None,
            "Hilfsobjekte oder Vorschauwelt in der Assetdatei")
    fordere(not any(o.type in ("LIGHT", "CAMERA") for o in scene.objects), "Licht/Kamera im Baustein")
    for gruppe in (bpy.data.objects, bpy.data.meshes, bpy.data.collections, bpy.data.materials, bpy.data.images):
        fordere(all(dat.library is None for dat in gruppe), "Externe Bibliotheksabhängigkeit")
    logos = [i for i in bpy.data.images if "schaefer-zeichen-180" in i.name.lower()]
    fordere(logos, "SCHÄFER-Bild fehlt")
    for im in bpy.data.images:
        if im.source == "FILE":
            fordere(im.packed_file is not None, f"Bild nicht gepackt: {im.name}")
    graph = bpy.context.evaluated_depsgraph_get()
    for name in NAMEN:
        col = bpy.data.collections[name]
        fordere(col.instance_offset.length < .001, "Sammlungsursprung verschoben")
        lo, hi = statistik(col, graph)
        if name == "hafen_kai":
            pruefe_kai(col, lo, hi)
        else:
            l, b = (110, 11.4) if name == "binnenschiff" else (80, 9.5)
            pruefe_schiff(col, lo, hi, l, b)


def pruefe_bilder():
    import numpy as np
    for name in ANSICHTEN:
        path = ORDNER / "vorschau" / (name + ".png")
        with path.open("rb") as datei:
            header = datei.read(24)
        fordere(header[:8] == b"\x89PNG\r\n\x1a\n" and struct.unpack(">II", header[16:24]) == (1600, 1000),
                f"{path.name}: PNG mit 1600 × 1000 erwartet")
        im = bpy.data.images.load(str(path), check_existing=False)
        pixel = np.empty(len(im.pixels), dtype=np.float32)
        im.pixels.foreach_get(pixel)
        stichprobe = pixel.reshape(1000, 1600, 4)[::10, ::10, :3]
        fordere(np.isfinite(stichprobe).all() and stichprobe.std() > .025,
                f"{path.name}: Leeres oder unlesbares Rendering")
        bpy.data.images.remove(im)
        print(f"[Hafen] {path.name}: 1600 × 1000, Bilddaten lesbar")


if __name__ == "__main__":
    ziel = ORDNER / "hafen.blend"
    bpy.ops.wm.open_mainfile(filepath=str(ziel))
    pruefe_szene()
    if "--nur-modell" not in sys.argv:
        pruefe_bilder()
    print("[Hafen] Prüfung bestanden.", flush=True)
