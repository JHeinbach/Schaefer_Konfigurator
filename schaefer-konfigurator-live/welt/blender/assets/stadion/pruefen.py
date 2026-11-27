# Inhalt: Unabhängige Abnahme der gespeicherten Bausteine und ihrer Cycles-Vorschaubilder.
# Blender -b --factory-startup --python-exit-code 1 --python /absoluter/pfad/pruefen.py
# Mit -- --nur-szene kann die Prüfung auch vor dem ersten Renderlauf ausgeführt werden.
import math
import struct
import sys
from pathlib import Path

DIR = Path(__file__).resolve().parent
BILDER = ("stadion","konzert","stadion_haupttribuene","stadion_umkleide_technik",
          "konzert_buehne","konzert_ausschank")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def bounds(objects):
    from mathutils import Vector
    pts=[obj.matrix_world @ Vector(point) for obj in objects for point in obj.bound_box]
    require(pts,"Keine Geometrie für Maße")
    return [(min(axis),max(axis)) for axis in zip(*pts)]


def dimensions(objects):
    return tuple(b-a for a,b in bounds(objects))


def by_prefix(objects,prefix):
    return [obj for obj in objects if obj.name.startswith(prefix)]


def shared(objects,prefix,count):
    found=by_prefix(objects,prefix)
    require(len(found)>=count,f"{prefix}: nur {len(found)} Objekte")
    require(len({o.data for o in found})<len(found),f"{prefix}: keine verknüpften Mesh-Daten")
    return found


def check_stadium(coll,objects):
    roof=coll.objects.get("dach_tribuene_haupt")
    require(roof is not None and roof.type=="EMPTY" and roof.get("abnehmbar")==True,
            "Dach-Leerobjekt oder abnehmbar-Eigenschaft fehlt")
    require(roof.location.y<0 and 18<=roof.location.z<=30,"Dachursprung außerhalb Haupttribüne")
    children=set(roof.children_recursive)
    for part in ("haut_tribuene_haupt","binder_tribuene_haupt","fassade_lochblech_haupt"):
        found=by_prefix(objects,part)
        require(found and set(found)<=children,f"Dach folgt nicht vollständig: {part}")
    for part in ("nord","ost","west"):
        roofs=by_prefix(objects,"haut_tribuene_"+part)
        require(roofs and not set(roofs)&children,f"Festdach {part} fehlt oder bewegt sich mit")
    require(len(by_prefix(objects,"flutlichtmast"))==4,"Vier Flutlichtmasten erforderlich")
    require(len(shared(objects,"tor_netzrahmen",2))==2,"Torzahl weicht ab")
    seats=shared(objects,"sitzreihe_",500)
    count=sum(o.get("sitze",0) for o in seats)
    require(23_000<=count<=27_000 and count==coll.get("sitzplaetze"),f"Sitzplatzzahl {count}")
    stripes=by_prefix(objects,"rasen_maehbahn")
    require(len(stripes)==18 and len({o.data.materials[0] for o in stripes})==2,"Mähmuster fehlt")
    w,h,_=dimensions(stripes)
    require(abs(w-105)<.01 and abs(h-68)<.01,f"Spielfeld {w:.3f} × {h:.3f}")
    racks=shared(objects,"rack_netzwerk_",2)
    require(len(racks)==2,"Technikraum braucht genau zwei Racks")
    kit=shared(objects,"spind_kabine_",24)+racks+shared(objects,"keg_kiosk",5)
    for o in kit+by_prefix(objects,"spind_sitzbank"):
        require(o not in children and -83<o.matrix_world.translation.y<-70,
                f"Ausstattung außerhalb des Aufschnitts oder unter Dach mitbewegt: {o.name}")
    require(len(by_prefix(objects,"spind_sitzbank"))>=4,"Kabinenbänke fehlen")
    require(len(by_prefix(objects,"portal_haupt"))>=1,"Haupteingang fehlt")
    for keg in by_prefix(objects,"keg_kiosk")[:1]:
        w,h,z=dimensions([keg])
        require(abs(z-.60)<.015 and abs(w-.41)<.015,f"KEG-Maße {w,h,z}")
    return f"{count:,} Sitzplätze, zwei Technikracks, {len(children)} abnehmbare Dachteile"


def check_concert(coll,objects,tri):
    crowd=shared(objects,"publikum_figur",1000)
    prototypes={o.data for o in crowd}
    budget=max(tri[m] for m in prototypes)
    require(budget<=2000,f"Figurenbudget {budget}")
    require(len(prototypes)>=8 and len(crowd)==coll.get("publikum"),"Publikumsvarianten oder Anzahl")
    for name in ("buehne_dachtraverse","led_hauptwand","led_seitenwand","lautsprecher_line_array",
                 "foh_mischpult","wellenbrecher_feld","bierstand_tresen","zapfanlage_mobil",
                 "zapf_mobil_hahn","foodtruck","wc_wagen","bauzaun_feld"):
        require(by_prefix(objects,name),f"Konzertausstattung fehlt: {name}")
    for name,n in (("bauzaun_feld",80),("keg_bierstand",5),("lautsprecher_line_array",8)):
        shared(objects,name,n)
    require(any(o.matrix_world.translation.y<-50 for o in by_prefix(objects,"eingang_turm")),
            "Konzert-Einlass liegt nicht auf der Südseite")
    for panel in by_prefix(objects,"led_seitenwand"):
        require(any(m.use_nodes and
                    m.node_tree.nodes.get("Principled BSDF").inputs["Emission Strength"].default_value>0
                    for m in panel.data.materials),"LED-Wand ohne Emission")
    return f"{len(crowd):,} Personen, {len(prototypes)} Figurenmeshes, max. {budget} Dreiecke je Figur"


def check_scene(bpy):
    sc=bpy.context.scene
    require(sc.unit_settings.system=="METRIC" and math.isclose(sc.unit_settings.scale_length,1),
            "Metrischer Maßstab fehlt")
    require(sc.world is None,"Vorschauwelt wurde in der Asset-Datei gespeichert")
    names={c.name for c in bpy.data.collections}
    require({"stadion","konzert"}<=names and names<={"stadion","konzert","_hilfe"},
            f"Unerwartete Sammlungen: {sorted(names)}")
    for obj in bpy.data.objects:
        groups={c.name for c in obj.users_collection}
        require(len(groups)==1 and groups<=names,f"Falsche Sammlungszuordnung: {obj.name}")
        if obj.type in ("LIGHT","CAMERA"):
            require(groups=={"_hilfe"},f"Licht/Kamera im Baustein: {obj.name}")
    for im in bpy.data.images:
        if im.source in ("FILE","TILED","SEQUENCE","MOVIE"):
            require(bool(im.packed_files),f"Externes Bild: {im.name}")
    current=bpy.context.window.view_layer
    try:
        for name,expected in (("stadion",(220,180)),("konzert",(150,120))):
            layer=sc.view_layers[name.capitalize()]
            bpy.context.window.view_layer=layer
            layer.update()
            coll=bpy.data.collections[name]
            objects=[o for o in coll.all_objects if o.type=="MESH"]
            raw=bounds(objects)
            w,h,z=(hi-lo for lo,hi in raw)
            require(all(abs(lo+hi)<.05 for lo,hi in raw[:2]) and abs(raw[2][0])<.02,
                    f"{name}: Bodenmitte {raw}")
            require(abs(w-expected[0])<.2 and abs(h-expected[1])<.2,f"{name}: Grundfläche {w,h}")
            require((28<z<34 if name=="stadion" else 16<z<24),f"{name}: Höhe {z}")
            tri={}
            for mesh in {o.data for o in objects}:
                require(not mesh.validate(verbose=False,clean_customdata=False),
                        f"Ungültige Meshdaten: {mesh.name}")
                mesh.calc_loop_triangles()
                tri[mesh]=len(mesh.loop_triangles)
                require(tri[mesh]>0 and all(m is not None for m in mesh.materials),mesh.name)
            total=sum(tri.values())
            require(total<=300_000,f"{name}: {total:,} eindeutige Dreiecke")
            detail=check_stadium(coll,objects) if name=="stadion" else check_concert(coll,objects,tri)
            print(f"[Prüfung] {name}: {w:.2f} × {h:.2f} × {z:.2f} m; "
                  f"{total:,} Dreiecke inkl. Beschriftung ohne Mehrfachzählung; {detail}")
    finally:
        bpy.context.window.view_layer=current
    print("[Prüfung] Sammlungen, Ursprung, Maße, Materialien, Instanzen und Ausstattung bestanden.")


def check_png(path,width,height):
    with path.open("rb") as src:
        header=src.read(24)
    require(len(header)==24 and header[:8]==b"\x89PNG\r\n\x1a\n" and header[12:16]==b"IHDR",
            f"Keine gültige PNG-Kopfdaten: {path}")
    dims=struct.unpack(">II",header[16:24])
    require(dims==(width,height),f"{path.name}: {dims} statt {(width,height)}")


if __name__=="__main__":
    import bpy
    target=DIR/"stadion.blend"
    bpy.ops.wm.open_mainfile(filepath=str(target))
    check_scene(bpy)
    if "--nur-szene" not in sys.argv:
        for name in BILDER:
            check_png(DIR/"vorschau"/(name+".png"),1600,1000)
        print(f"[Prüfung] {len(BILDER)} PNGs mit 1600 × 1000 Pixeln.")
