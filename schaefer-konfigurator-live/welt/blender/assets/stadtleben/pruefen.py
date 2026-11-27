# Inhalt: Geometrievertrag, Animationsachsen und Host-Prüfung für das Stadtleben-Paket.
"""python3 pruefen.py --geometrie prüft die Quelldaten ohne Blender.
Unter Blender öffnet das Skript die gespeicherte Bibliothek und prüft auch die PNGs.
Mit -- --nur-blend entfällt die Bildprüfung.
"""
import math
import runpy
import struct
import sys
import zlib
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

HERE=Path(__file__).resolve().parent
# Zulässige Gesamtabmessungen in der Reihenfolge X, Y, Z (inklusive Anbauteilen).
SOLL={
    "geschaeftshaus_1": ((18,21),(12,16),(15,19)),
    "geschaeftshaus_2": ((21,25),(12,16),(18,23)),
    "geschaeftshaus_3": ((25,28),(12,16),(19,23)),
    "eckhaus": ((29,31),(29,31),(17,22)),
    "marktstand_reihe": ((23,25),(3.8,4.2),(2.8,3.7)),
    "cafe_terrasse": ((11.8,12.2),(7.8,8.2),(2.7,3.4)),
    "brunnen": ((9.8,10.2),(9.8,10.2),(3.4,5)),
    "stadtmoebel": ((9.8,10.2),(2.8,3.2),(3.6,4.5)),
    "bus": ((2.45,2.70),(11.8,12.2),(3.1,3.6)),
    "strassenbahn": ((2.48,2.75),(29.8,30.3),(4.1,5.05)),
    "spielplatz": ((14.8,15.2),(11.8,12.2),(3.3,4.4)),
    "baustelle": ((24,26),(19,21),(34,36)),
}
GEBAEUDE={"geschaeftshaus_1","geschaeftshaus_2","geschaeftshaus_3","eckhaus"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def bounds(points):
    axes=list(zip(*points))
    return tuple(map(min,axes)),tuple(map(max,axes))


@dataclass
class Piece:
    name: str
    mesh_id: object
    pos: tuple
    vertices: list
    triangles: int
    materials: set


def features(name,by):
    def count(key,minimum,maximum=None):
        actual=len(by[key])
        require(minimum<=actual<=(minimum if maximum is None else maximum),
                f"{name}: Anzahl {key} = {actual}")

    def linked(key):
        parts=by[key]
        require(len({p.mesh_id for p in parts})<len(parts),f"{name}: Meshteilung {key}")

    if name in GEBAEUDE:
        shop_doors=by["tuer_laden"]
        for door in shop_doors:
            lo,hi=bounds(door.vertices)
            require(abs(lo[0]-door.pos[0])<.005 and hi[0]-lo[0]>1.2 and door.pos[1]<0,
                    f"{name}: Lage/Bandachse der Ladentür")
        count("schaufenster",len(shop_doors))
        count("markise",len(shop_doors))
        linked("schaufenster")
        if name=="eckhaus":
            count("blockrand_l",1)
            count("cafe_tassenschild",1)
            count("bistrotisch",5)
            require(all(x<0 or y<0 for x,y,z in by["blockrand_l"][0].vertices),
                    "Eckhaus: L-Grundriss mit freiem Hof im Nordosten")
            count("tuer_laden",4)
        else:
            n=int(name[-1])
            count("tuer_laden",3)
            levels={round(p.pos[2],3) for p in by["wohnfenster"]}
            require(len(levels)==2+n,f"{name}: Anzahl der Wohngeschosse")
            require(by["balkon"],f"{name}: Balkone fehlen")
            count("gaubenfenster" if n<3 else "oberlicht",3)
            require({"kalk","ziegel","anthrazit"}.intersection(by["wohnfassade"][0].materials)
                    ==[{"kalk"},{"ziegel"},{"anthrazit"}][n-1],f"{name}: Fassadenmaterial")
    elif name=="marktstand_reihe":
        count("marktstand",6)
        count("warenauslage",24)
        linked("marktstand")
        require(all("weiss" in p.materials and p.materials.intersection({"gelb","rot","gruen"})
                    for p in by["marktstand"]),"Markt: Streifendächer")
        require({"orange","tomate","apfel","laub"}.issubset(set.union(*(p.materials for p in by["warenauslage"]))),
                "Markt: Sorten der Auslage")
    elif name=="cafe_terrasse":
        count("bistrotisch",8,10)
        count("bistrostuhl",2*len(by["bistrotisch"]))
        count("sonnenschirm",4)
        linked("bistrotisch")
    elif name=="brunnen":
        count("brunnenbecken",1)
        count("wasserbogen",8)
        require({"wasser","gischt"}<=by["brunnenbecken"][0].materials,"Brunnen: Wasser/Fontäne")
        linked("wasserbogen")
    elif name=="stadtmoebel":
        for key,n in (("sitzbank",2),("laterne",2),("anlehnbuegel",5),("fahrrad",3),("pflanzkuebel",3)):
            count(key,n)
    elif name in ("bus","strassenbahn"):
        count("wagenkasten_vorn",1)
        is_tram=name=="strassenbahn"
        count("wagenkasten_hinten",int(is_tram))
        if is_tram:
            count("faltenbalg",1)
            count("stromabnehmer",1)
        front=by["wagenkasten_vorn"][0]
        require({"blau","weiss","glas"}<=front.materials,f"{name}: Lackierung oder Verglasung")
        require(front.pos[1]<.15 and (not is_tram or front.pos[1]<-7),f"{name}: Front nach −Y")
        wheels=[p for key,parts in by.items() if key.startswith("rad_") for p in parts]
        require(len(wheels)==(8 if is_tram else 4) and len({p.mesh_id for p in wheels})==1,
                f"{name}: Radanzahl oder Meshteilung")
        for wheel in wheels:
            lo,hi=bounds(wheel.vertices)
            require(hi[0]-lo[0]<.34 and hi[1]-lo[1]>.84 and abs(lo[2])<.004 and
                    all(abs((lo[i]+hi[i])/2-wheel.pos[i])<.004 for i in range(3)),
                    f"{wheel.name}: Radachse oder Bodenkontakt")
    elif name=="spielplatz":
        for key in ("sandkasten","rutschenturm","schaukel","klettergeruest"):
            count(key,1)
    elif name=="baustelle":
        count("rohbaudecke",3)
        count("baucontainer",1)
        count("bauzaun",20)
        count("rotor_kran",1)
        count("kranmast",1)
        rotor=by["rotor_kran"][0]
        mast=by["kranmast"][0]
        lo,hi=bounds(rotor.vertices)
        require(math.dist(rotor.pos[:2],mast.pos[:2])<.002 and
                abs(bounds(mast.vertices)[1][2]-rotor.pos[2])<.002 and
                rotor.pos[0]-lo[0]>5 and hi[0]-rotor.pos[0]>18 and lo[2]<rotor.pos[2]-7,
                "Baustelle: Drehpunkt, Ausleger, Gegengewicht oder Haken")


def contract(name,parts):
    require(parts and all(p.name.isascii() for p in parts),name+": Objekte oder Namen")
    triangles=sum(p.triangles for p in parts)
    limit=25_000 if name in GEBAEUDE else 40_000
    require(0<triangles<limit,f"{name}: {triangles} Dreiecke bei Limit < {limit}")
    lo,hi=bounds(v for p in parts for v in p.vertices)
    size=[hi[i]-lo[i] for i in range(3)]
    require(all(a<=v<=b for v,(a,b) in zip(size,SOLL[name])),f"{name}: Ausdehnung {size}")
    require(abs(lo[2])<.003 and max(abs(lo[i]+hi[i]) for i in (0,1))<.006,
            f"{name}: Ursprung/Boden {lo} bis {hi}")
    by=defaultdict(list)
    for p in parts:
        by[p.name].append(p)
    features(name,by)
    print(f"{name:20} {size[0]:6.2f} × {size[1]:5.2f} × {size[2]:5.2f} m   "
          f"{triangles:6d} Dreiecke   min Z {lo[2]:.3f}",flush=True)


def check_geometry():
    g=runpy.run_path(str(HERE/"stadtleben.py"))
    assets=g["assets"]()
    require(len(assets)==len(SOLL) and {a.name for a in assets}==set(SOLL),"Sammlungsnamen oder Anzahl")
    require(g["PALETTE"]["blau"][0]=="009FE3","SCHÄFER-Blau")
    checked={}
    for asset in assets:
        parts=[]
        for part in asset.parts:
            m=part.mesh
            if m not in checked:
                require(all(all(map(math.isfinite,p)) and len(p)==3 for p in m.vertices),
                        f"{part.name}: Koordinaten")
                require(len(m.faces)==len(m.materials)>0 and set(m.materials)<=g["PALETTE"].keys(),
                        f"{part.name}: Materialzuordnung")
                for face in m.faces:
                    require(len(face)==len(set(face))>=3 and min(face)>=0 and max(face)<len(m.vertices),
                            f"{part.name}: Polygonindizes")
                    pts=[m.vertices[i] for i in face]
                    # Vektorfläche eines ebenen Polygons, auch bei konkaven Deckflächen.
                    area=[sum(p[j]*q[k]-p[k]*q[j] for p,q in zip(pts,pts[1:]+pts[:1]))
                          for j,k in ((1,2),(2,0),(0,1))]
                    require(math.hypot(*area)>1.e-8,f"{part.name}: Fläche ohne Inhalt")
                checked[m]=sum(len(f)-2 for f in m.faces)
            parts.append(Piece(part.name,id(m),part.pos,list(part.points()),checked[m],set(m.materials)))
        contract(asset.name,parts)
    print("Quelldaten aller zwölf Sammlungen geprüft.")


def check_scene(bpy):
    scene=bpy.context.scene
    require(scene.unit_settings.system=="METRIC" and abs(scene.unit_settings.scale_length-1)<.0001,
            "Maßsystem der Bibliothek")
    require(scene.world is None and scene.camera is None and not len(scene.collection.objects),
            "Welt, Kamera oder lose Objekte in der Bibliothek")
    require({c.name for c in scene.collection.children}==set(SOLL) and
            {c.name for c in bpy.data.collections}==set(SOLL),"Sammlungsliste der Bibliothek")
    for o in bpy.data.objects:
        require(o.type=="MESH" and len(o.users_collection)==1 and o.users_collection[0].name in SOLL,
                o.name+": Objekttyp oder Sammlung")
    require(not any(im.source in {"FILE","TILED","SEQUENCE","MOVIE"} for im in bpy.data.images),
            "Bildabhängigkeit im prozeduralen Paket")
    for mat in bpy.data.materials:
        if not mat.name.startswith("stadtleben_"):
            continue
        require(mat.use_nodes and any(n.type=="BSDF_PRINCIPLED" for n in mat.node_tree.nodes)
                and not any(n.type=="TEX_IMAGE" for n in mat.node_tree.nodes),mat.name+": Shader")
    blue=bpy.data.materials["stadtleben_blau"].node_tree.nodes.get("Principled BSDF")
    rgb=blue.inputs["Base Color"].default_value
    require(all(abs(c-v)<.0001 for c,v in zip(rgb,(0,((159/255+.055)/1.055)**2.4,
                                                    ((227/255+.055)/1.055)**2.4,1))),
            "SCHÄFER-Blau muss sRGB #009FE3 entsprechen")
    deps=bpy.context.evaluated_depsgraph_get()
    for name in SOLL:
        col=bpy.data.collections[name]
        require(not col.children and not col.hide_render and col.instance_offset.length<.0001,
                name+": Unterstruktur, Sichtbarkeit oder Versatz")
        parts=[]
        for o in col.objects:
            require(o.name.isascii() and not o.hide_render and o.parent is None,o.name+": Objektzustand")
            obj=o.evaluated_get(deps)
            mesh=obj.to_mesh()
            try:
                mesh.calc_loop_triangles()
                require(len(mesh.loop_triangles)>0 and len(mesh.materials)>0 and
                        all(m is not None and m.name.startswith("stadtleben_") for m in mesh.materials),
                        o.name+": Mesh oder Material")
                keys={m.name.removeprefix("stadtleben_") for m in mesh.materials}
                parts.append(Piece(o.name.split(".")[0],o.data.as_pointer(),tuple(obj.matrix_world.translation),
                                   [tuple(obj.matrix_world @ v.co) for v in mesh.vertices],
                                   len(mesh.loop_triangles),keys))
                if o.name=="rotor_kran":
                    require(max(map(abs,o.rotation_euler))<.0001 and not o.lock_rotation[2],
                            "Drehung des Auslegers um Z")
            finally:
                obj.to_mesh_clear()
        contract(name,parts)
    print("Blender-Szene geprüft.")


def check_images():
    for name in SOLL:
        path=HERE/"vorschau"/(name+".png")
        with path.open("rb") as f:
            require(f.read(8)==b"\x89PNG\r\n\x1a\n",name+": PNG-Signatur")
            first=True
            pixels=0
            while True:
                header=f.read(8)
                require(len(header)==8,name+": PNG unvollständig")
                length,kind=struct.unpack(">I4s",header)
                data=f.read(length)
                require(len(data)==length and f.read(4)==struct.pack(">I",zlib.crc32(kind+data)),
                        name+": PNG-Prüfsumme")
                if first:
                    require(kind==b"IHDR" and length==13 and struct.unpack(">II",data[:8])==(1600,1000),
                            name+": Vorschauformat")
                    first=False
                if kind==b"IDAT":
                    pixels+=length
                if kind==b"IEND":
                    require(length==0 and pixels>0 and not f.read(1),name+": PNG-Ende")
                    break
    print("Zwölf PNGs mit 1600 × 1000 Pixeln geprüft.")


if __name__=="__main__":
    if "--geometrie" in sys.argv:
        check_geometry()
    else:
        try:
            import bpy
        except ModuleNotFoundError:
            check_geometry()
        else:
            bpy.ops.wm.open_mainfile(filepath=str(HERE/"stadtleben.blend"))
            check_scene(bpy)
            if "--nur-blend" not in sys.argv:
                check_images()
