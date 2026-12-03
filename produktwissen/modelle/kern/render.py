"""Inhalt: Prüf-Renderings (Cycles auf der CPU – läuft ohne Grafikkarte) in Katalog-/Fotoperspektive: Studiolicht,
heller Boden, Kamera aus Azimut/Höhenwinkel automatisch auf die Produkthülle eingepasst.
"""
import math
import os

import bpy
from mathutils import Vector

from . import export, geo

S = geo.S


def einrichten(aufloesung=(900, 1200), proben=48, hintergrund=0.92, belichtung=-0.55, gpu=False):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    if gpu:
        sc.cycles.device = gpu_einschalten()
    sc.cycles.samples = proben
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = aufloesung
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in
                                                        sc.view_settings.bl_rna.properties["view_transform"].enum_items] \
        else "Filmic"
    sc.view_settings.exposure = belichtung     # RAL-Hellgrau (7035) soll grau, nicht weiß erscheinen
    welt = bpy.data.worlds.get("PRUEF_WELT") or bpy.data.worlds.new("PRUEF_WELT")
    welt.use_nodes = True
    bg = welt.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (hintergrund, hintergrund, hintergrund, 1)
    bg.inputs[1].default_value = 0.8
    sc.world = welt
    lo, hi = export.huelle_mm()
    groesse = max(hi[i] - lo[i] for i in range(3)) * S
    mitte = Vector([(lo[i] + hi[i]) / 2 * S for i in range(3)])
    _licht("PRUEF_KEY", mitte + Vector((-1.2, -2.0, 1.6)) * groesse, 260 * groesse ** 2, groesse * 1.6)
    _licht("PRUEF_FILL", mitte + Vector((1.8, -1.2, 0.6)) * groesse, 110 * groesse ** 2, groesse * 2.0)
    _licht("PRUEF_RIM", mitte + Vector((0.6, 2.0, 1.8)) * groesse, 160 * groesse ** 2, groesse * 1.2)
    if not bpy.data.objects.get("PRUEF_BODEN"):
        bpy.ops.mesh.primitive_plane_add(size=groesse * 20, location=(mitte.x, mitte.y, lo[2] * S - 0.0005))
        boden = bpy.context.active_object
        boden.name = "PRUEF_BODEN"
        m = bpy.data.materials.new("PRUEF_BODEN_MAT")
        m.use_nodes = True
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.8, 0.8, 0.8, 1)
        m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.6
        boden.data.materials.append(m)
        boden["rolle"] = "pruefhilfe"
    return mitte, groesse


def gpu_einschalten():
    """Schaltet die beste verfügbare GPU für Cycles ein (OPTIX > CUDA > HIP > METAL > ONEAPI); sonst CPU."""
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
    except KeyError:
        return "CPU"
    for typ in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            prefs.compute_device_type = typ
            prefs.get_devices()
        except (TypeError, ValueError):
            continue
        geraete = [d for d in prefs.devices if d.type == typ]
        if geraete:
            for d in prefs.devices:
                d.use = d.type == typ
            print("Render-Gerät:", typ, [d.name for d in geraete])
            return "GPU"
    print("Keine GPU gefunden – Rendern auf der CPU")
    return "CPU"


def _licht(name, ort, energie, groesse):
    ob = bpy.data.objects.get(name)
    if ob is None:
        li = bpy.data.lights.new(name, "AREA")
        ob = bpy.data.objects.new(name, li)
        bpy.context.scene.collection.objects.link(ob)
    ob.data.energy = energie
    ob.data.size = groesse
    ob.location = ort
    richtung = (Vector((0, 0, 0)) - ort)
    ob.rotation_euler = richtung.to_track_quat("-Z", "Y").to_euler()


def ansicht(datei, azimut=-30.0, hoehe=12.0, brennweite=50.0, rand=1.12, ziel=None, abstand=None, rendern=True):
    """Rendert eine Ansicht. azimut 0° = genau von vorn (−Y), positiv = von rechts; hoehe = Blick von oben (Grad).
    rendern=False: nur Kamera und Zieldatei setzen (z. B. für sichtbares Rendern in der Blender-Oberfläche)."""
    sc = bpy.context.scene
    lo, hi = export.huelle_mm()
    mitte = Vector([(lo[i] + hi[i]) / 2 * S for i in range(3)]) if ziel is None else Vector(ziel) * S
    cam = bpy.data.objects.get("PRUEF_KAMERA")
    if cam is None:
        cam = bpy.data.objects.new("PRUEF_KAMERA", bpy.data.cameras.new("PRUEF_KAMERA"))
        sc.collection.objects.link(cam)
    cam.data.lens = brennweite
    sc.camera = cam
    a, e = math.radians(azimut), math.radians(hoehe)
    richtung = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    if abstand is None:
        ecken = [Vector((x, y, z)) * S for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]
        radius = max((c - mitte).length for c in ecken)
        fov = 2 * math.atan(cam.data.sensor_width / 2 / brennweite)
        fov = min(fov, fov * sc.render.resolution_x / sc.render.resolution_y) if sc.render.resolution_x < \
            sc.render.resolution_y else fov
        abstand = radius * rand / math.sin(fov / 2)
    else:
        abstand = abstand * S
    cam.location = mitte + richtung * abstand
    cam.rotation_euler = (-richtung).to_track_quat("-Z", "Y").to_euler()
    os.makedirs(os.path.dirname(datei), exist_ok=True)
    sc.render.filepath = datei
    if rendern:
        bpy.ops.render.render(write_still=True)
    return datei
