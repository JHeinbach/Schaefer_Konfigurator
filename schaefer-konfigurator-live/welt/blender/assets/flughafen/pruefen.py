"""Eigenständige Prüfung der gespeicherten flughafen.blend und ihrer Cycles-PNGs.

Aufruf: Blender -b --factory-startup --python-exit-code 1 --python /…/pruefen.py
"""
import struct
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
BLEND = HERE / "flughafen.blend"
COLLECTIONS = ("flughafen", "flugzeug_regional", "flugzeug_business", "vorfeldfahrzeuge")
PREVIEWS = ("luftbild", "vorfeld", "terminal", "terminal_ohne_dach", "terminal_galerie",
            "terminal_serverraum", "flugzeug_regional", "flugzeug_business", "vorfeldfahrzeuge")


def check(condition, error):
    if not condition:
        raise AssertionError(error)


def objects_named(collection, name):
    return [o for o in collection.objects if o.name == name or o.name.startswith(name + ".")]


def corners(obj):
    return [obj.matrix_world @ Vector(p) for p in obj.bound_box]


def limits(points):
    points = list(points)
    check(points, "Leere Geometrie")
    return (Vector([min(p[i] for p in points) for i in range(3)]),
            Vector([max(p[i] for p in points) for i in range(3)]))


def near(a, b, eps=.001):
    return abs(a-b) <= eps


def dimensions(obj, xy):
    low, high = limits(corners(obj))
    check(all(near(high[i]-low[i], size, .02) for i, size in enumerate(xy)),
          f"{obj.name}: Maße {list(high-low)} statt {xy}")
    return low, high


def collection_stats(col):
    graph = bpy.context.evaluated_depsgraph_get()
    points = []
    mesh_counts = {}
    for obj in col.objects:
        if obj.type not in {"MESH", "FONT", "CURVE"}:
            continue
        points.extend(corners(obj))
        if obj.data in mesh_counts:
            continue
        evaluated = obj.evaluated_get(graph)
        mesh = evaluated.to_mesh()
        try:
            mesh.calc_loop_triangles()
            mesh_counts[obj.data] = len(mesh.loop_triangles)
        finally:
            evaluated.to_mesh_clear()
    low, high = limits(points)
    total = sum(mesh_counts.values())
    check(0 < total <= 300_000, f"{col.name}: {total} Dreiecke (SPEC-Ziel 300000)")
    check(abs(low.z) < .025, f"{col.name}: Boden {low.z:.3f} m")
    check(col.instance_offset.length < .001, f"{col.name}: Sammlungsversatz")
    size = high-low
    print(f"{col.name}: {size.x:.2f} × {size.y:.2f} × {size.z:.2f} m, "
          f"min Z {low.z:.3f} m, {total} Dreiecke ohne Instanzen, {len(col.objects)} Objekte")
    return low, high


def airport_checks(airport):
    obj = bpy.data.objects
    lo, hi = dimensions(obj["start_landebahn"], (1400, 45))
    check((lo+hi).xy.length < .001, "Bahnmittelpunkt versetzt")
    apron_low, apron_high = dimensions(obj["vorfeld"], (250, 90))
    base_low, base_high = dimensions(obj["terminal_boden"], (90, 35))
    check(base_high.y < apron_low.y < apron_high.y < lo.y, "Lage von Terminal/Vorfeld/Bahn")
    check(obj["rollweg_parallel"].location.y < -22.5, "Rollweg liegt auf der falschen Seite")
    for number, end in (("09",-1),("27",1)):
        sign = obj["bahnnummer_"+number]
        check(sign.data.body == number and sign.location.x*end > 600, f"Schwelle {number}")
        up = sign.matrix_world.to_quaternion() @ Vector((0,1,0))
        check(up.x*end < -.99, f"Pistennummer {number} aus Anflugrichtung verdreht")
    for name in ("schwelle", "aufsetzzone", "pistenmittellinie", "pistenfuge",
                 "rollweg_kurve", "stand_einrolllinie", "randfeuer_optik", "windsack",
                 "sicherheitszaun", "feuerwache", "lagertank", "parkplatz", "tower_kanzelglas",
                 "hangar_schiebetor_offen", "check_in_schalter", "wartesitz", "galerie_decke"):
        check(objects_named(airport, name), f"Flughafenelement fehlt: {name}")
    roof = obj["dach_terminal"]
    check(roof.type=="EMPTY" and roof.get("abnehmbar") is True, "Dachvertrag")
    children = set(roof.children_recursive)
    for name in ("dachhaut_terminal","sheddach_lichtband","stehfalz","lichtband_sprosse","shed_stirn","dach_gesims"):
        group = objects_named(airport, name)
        check(group and set(group) <= children, f"{name} nicht vollständig abnehmbar")
    roof_low, _ = limits(p for child in children for p in corners(child))
    check(8 < roof_low.z < 10, "Traufhöhe Terminal")
    for name, n in (("rack_schrank",4), ("spind_korpus",39)):
        group = objects_named(airport,name)
        check(len(group)==n and len({o.data for o in group})==1, f"{name}: Zahl oder Datenverknüpfung")
        for o in group:
            low,high = limits(corners(o))
            check(all(base_low[i] < low[i] and high[i] < base_high[i] for i in (0,1))
                  and 4 < low.z < high.z < roof_low.z and o not in children, f"{o.name}: Lage im Terminal")
    panels = objects_named(airport,"lochblech_sonnenschutz")
    check(len(panels)>=10 and len({o.data for o in panels})==1 and len(panels[0].data.polygons)>=900,
          "Lochblechfelder fehlen oder ohne Lochgeometrie")
    check(28 <= max(p.z for p in corners(obj["tower_antenne"])) <= 33, "Towerhöhe")
    hangar_lo,hangar_hi = dimensions(obj["hangar_boden"], (60,45))
    parked = obj["hangar_businessjet"]
    check(parked.instance_collection==bpy.data.collections["flugzeug_business"], "Hangarinstanz fehlt")
    nested = [parked.matrix_world @ p for part in parked.instance_collection.objects
              if part.type=="MESH" for p in corners(part)]
    low,high = limits(nested)
    check(all(hangar_lo[i] <= low[i] and high[i] <= hangar_hi[i] for i in (0,1))
          and abs(low.z-hangar_hi.z)<.02 and high.z < 10.15, "Hangarflugzeug kollidiert mit Hülle")
    check({o.instance_collection.name for o in airport.objects if o.instance_collection} ==
          set(COLLECTIONS[1:]), "Sammlungsinstanzen am Flughafen unvollständig")


def aircraft_checks(col, low, high, width, length):
    check(abs((high-low).x-width)<.5 and abs((high-low).y-length)<.12,
          f"Flugzeugabmessungen {col.name}")
    check(max(abs((low.x+high.x)/2),abs((low.y+high.y)/2))<.05, f"Ursprung {col.name}")
    engines = objects_named(col, "triebwerk_gondel")
    check(len(engines)==2 and engines[0].data==engines[1].data, "Triebwerkspaar")
    check(len(objects_named(col,"rad_haupt"))==4 and len(objects_named(col,"rad_bug"))==2, "Fahrwerk")
    if col.name=="flugzeug_regional":
        wing_z = min(p.z for p in corners(objects_named(col,"tragflaeche")[0]))
        check(all(o.matrix_world.translation.z < wing_z for o in engines), "Triebwerke nicht unter Tragflächen")


def inspect_images():
    for name in PREVIEWS:
        path = HERE/"vorschau"/(name+".png")
        with path.open("rb") as fh:
            header = fh.read(24)
        check(header[:8] == b"\x89PNG\r\n\x1a\n" and struct.unpack(">II",header[16:24])==(1600,1000),
              f"{path.name}: PNG-Abmessungen")
        image = bpy.data.images.load(str(path), check_existing=False)
        check(tuple(image.size)==(1600,1000), f"{path.name}: Bild konnte nicht dekodiert werden")
        luminances = []
        for y in range(65,1000,120):
            for x in range(45,1600,95):
                i=(y*1600+x)*4
                luminances.append(sum(image.pixels[i:i+3])/3)
        check(max(luminances)-min(luminances)>.07, f"{path.name}: leeres Bild")
        bpy.data.images.remove(image)
    print(f"{len(PREVIEWS)} PNGs dekodiert, 1600 × 1000 Pixel, Bildinhalt vorhanden")


def append_check():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(str(BLEND),link=False) as (_,target):
        target.collections=["flughafen"]
    airport=target.collections[0]
    bpy.context.scene.collection.children.link(airport)
    placements = [o for o in airport.objects if o.instance_collection]
    check(len(placements)==5 and all(o.instance_collection.objects for o in placements),
          "Append: abhängige Bausteine unvollständig")
    graph = bpy.context.evaluated_depsgraph_get()
    # Der RNA-Iterator räumt die temporären Instanzlisten am Ende der
    # Iteration auf. Zugleich prüfen wir jeden einzelnen Flugzeugrumpf.
    visible_fuselages = sum(1 for item in graph.object_instances
                            if item.is_instance and item.object.original.name.startswith("rumpf"))
    check(visible_fuselages == 4, f"Append: {visible_fuselages} statt vier Flugzeugrümpfen")
    print("Append in leere Szene: Flughafen und alle fünf Platzierungen ausgewertet")


def main():
    bpy.ops.wm.open_mainfile(filepath=str(BLEND))
    scene=bpy.context.scene
    check(scene.unit_settings.system=="METRIC" and near(scene.unit_settings.scale_length,1), "Maßstab")
    check(set(bpy.data.collections.keys())==set(COLLECTIONS), "Asset-Sammlungen unvollständig")
    check(not scene.collection.objects, "Objekte außerhalb der Bausteine")
    check(scene.world is None and all(o.type not in {"CAMERA","LIGHT"} for o in bpy.data.objects),
          "Vorschauumgebung im Asset gespeichert")
    check(all(len(o.users_collection)==1 for o in bpy.data.objects), "Unzugeordnete oder doppelt verlinkte Objekte")
    check(all(i.packed_file for i in bpy.data.images if i.source in {"FILE","TILED","SEQUENCE","MOVIE"}),
          "Ungepacktes externes Bild")
    for col in scene.collection.children:
        layer=bpy.context.view_layer.layer_collection.children[col.name]
        check(layer.exclude==(col.name!="flughafen"), f"{col.name}: Sichtbarkeit beim Öffnen")
        layer.exclude=False
    bpy.context.view_layer.update()
    for key in COLLECTIONS:
        col=bpy.data.collections[key]
        low,high=collection_stats(col)
        if key=="flughafen":
            airport_checks(col)
        elif key.startswith("flugzeug"):
            width,length=(28,30) if key=="flugzeug_regional" else (18.8,20)
            aircraft_checks(col,low,high,width,length)
        else:
            check((low+high).xy.length<.02, "Fahrzeuggruppe nicht zentriert")
            for name in ("tankwagen_chassis","gepaeckschlepper","gepaeckwagen","fluggasttreppe_chassis","follow_me"):
                check(objects_named(col,name), f"Vorfeldfahrzeug fehlt: {name}")
    inspect_images()
    append_check()
    print("BESTANDEN: flughafen.blend und alle Vorschauen")


if __name__=="__main__":
    main()

