"""Inhalt: Export nach Modellvertrag – GLB (Y oben, Vorderseite +Z, Extras, Animationsclips aus NLA-Spuren) und
Begleitdatei `<name>.modell.json` mit Maßen, Farbzonen, Bewegungen (Plattform `model.movements`), Animationen,
Bedingungen, Anzeigen und Teileliste mit Belegklassen.
"""
import json
import os

import bpy
from mathutils import Vector

from . import geo, szene

S = geo.S


def huelle_mm(nur_sichtbar=True):
    """Achsparallele Hülle aller Meshes in Weltkoordinaten (mm, Blender-Achsen)."""
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    geo.welt_aktualisieren()
    for ob in bpy.data.objects:
        if ob.type != "MESH" or (nur_sichtbar and ob.hide_render) or ob.get("rolle") in ("anzeige_segment", "pruefhilfe"):
            continue
        for c in ob.bound_box:
            w = ob.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w))
            hi = Vector(map(max, hi, w))
    return [round(v / S, 2) for v in lo], [round(v / S, 2) for v in hi]


def teileliste():
    out = []
    for ob in sorted(bpy.data.objects, key=lambda o: o.name):
        if ob.type != "MESH" or ob.get("rolle") == "anzeige_segment":
            continue
        out.append({k: ob.get(k) for k in ("component_id", "component_name", "part_group", "verification_level",
                                             "source_reference", "material")} | {
            "knoten": ob.name, "material_slot": ob.active_material.name if ob.active_material else None,
            "dreiecke": sum(len(p.vertices) - 2 for p in ob.data.polygons)})
    return out


def glb(pfad, animationen=True):
    os.makedirs(os.path.dirname(pfad), exist_ok=True)
    szene.grundstellung()
    kw = dict(filepath=pfad, export_format="GLB", export_yup=True, export_apply=True, export_extras=True,
              export_texcoords=True, export_normals=True, export_materials="EXPORT", export_cameras=False,
              export_lights=False, export_animations=animationen, use_selection=False)
    if animationen:
        kw.update(export_animation_mode="ACTIONS", export_force_sampling=False, export_frame_range=False,
                  export_anim_single_armature=False)
    szene.nla(True)
    try:
        try:
            bpy.ops.export_scene.gltf(**kw)
        except TypeError:
            for k in ("export_anim_single_armature", "export_frame_range"):
                kw.pop(k, None)
            bpy.ops.export_scene.gltf(**kw)
    finally:
        szene.nla(False)
        szene.grundstellung()
    if animationen:
        clips_zusammenfassen(pfad)
    return pfad


def clips_zusammenfassen(pfad):
    """Fasst die je Objekt exportierten Animationen '<clip>__<objekt>' zu je einem glTF-Clip '<clip>' zusammen
    (nur JSON-Teil des GLB; Binärdaten bleiben unverändert)."""
    import struct
    with open(pfad, "rb") as f:
        daten = f.read()
    laenge = struct.unpack("<I", daten[12:16])[0]
    j = json.loads(daten[20:20 + laenge])
    rest = daten[20 + laenge:]
    gruppen = {}
    for a in j.get("animations", []):
        name = a.get("name", "").split("__")[0]
        g = gruppen.setdefault(name, {"name": name, "channels": [], "samplers": []})
        off = len(g["samplers"])
        g["samplers"] += a["samplers"]
        for c in a["channels"]:
            g["channels"].append(dict(c, sampler=c["sampler"] + off))
    if not gruppen:
        return
    j["animations"] = list(gruppen.values())
    js = json.dumps(j, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    js += b" " * ((4 - len(js) % 4) % 4)
    gesamt = 12 + 8 + len(js) + len(rest)
    kopf = daten[:8] + struct.pack("<I", gesamt) + struct.pack("<I", len(js)) + b"JSON"
    with open(pfad, "wb") as f:
        f.write(kopf + js + rest)


def modell_json(pfad, produkt_info, clips=()):
    """Begleitdatei für Konfigurator/Wissensdatenbank."""
    lo, hi = huelle_mm()
    zonen = sorted({m.name for m in bpy.data.materials if m.name.startswith("ZONE_") and m.users})
    daten = {
        "produkt": produkt_info,
        "vertrag": {"einheit": "Meter", "oben": "+Y", "vorne": "+Z", "ursprung": "Boden unter Mitte Grundfläche"},
        "masse_mm": {"breite": round(hi[0] - lo[0], 1), "tiefe": round(hi[1] - lo[1], 1),
                     "hoehe": round(hi[2] - lo[2], 1), "huelle_blender_min": lo, "huelle_blender_max": hi},
        "farbzonen": [{"material": z, "ral_standard": bpy.data.materials[z].get("ral"),
                       "ral_name": bpy.data.materials[z].get("ral_name")} for z in zonen],
        "model": {"type": "glb", "upAxis": "y", "scale": 1,
                  "dimensions": {"width": round(hi[0] - lo[0], 1), "height": round(hi[2] - lo[2], 1),
                                 "depth": round(hi[1] - lo[1], 1)},
                  "movements": szene.vertrag_bewegungen(),
                  "animations": [{"id": c["id"], "clip": c["id"], "label": c["label"], "kind": c["kind"]}
                                 for c in clips]},
        "funktionen": szene.beschreibung(),
        "teile": teileliste(),
    }
    with open(pfad, "w", encoding="utf-8") as f:
        json.dump(daten, f, ensure_ascii=False, indent=1)
    return daten
