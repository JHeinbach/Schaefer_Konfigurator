# Inhalt: Statische Geometrieprüfung und Integrationstest für die acht Designer-Bausteine.
"""python3 /…/pruefen.py [--geometrie]
Blender -b --factory-startup --python-exit-code 1 --python /…/pruefen.py
Der Blender-Test öffnet design.blend von Platte und prüft alle acht PNGs.
Mit -- --nur-blend wird ausschließlich die gespeicherte Bibliothek geprüft.
"""
import math
import runpy
import struct
import sys
import zlib
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

HERE = Path(__file__).resolve().parent
LIMIT = 60_000
# Unabhängige Sollwerte für die Gesamtausdehnung mit Podest, Dachaufbau bzw. Brückenköpfen.
SOLL = {
    "turm_dreh": ((37,40),(33,36),(109.99,110.01)),
    "turm_glas_1": ((36,40),(28,32),(69.99,70.01)),
    "turm_glas_2": ((32,36),(32,36),(84.99,85.01)),
    "wohnturm_balkon": ((32,36),(28,32),(59.99,60.01)),
    "kulturzentrum": ((89,91),(59,61),(20,28)),
    "bueroriegel_design": ((119.99,120.01),(31,37),(21,25)),
    "bogenbruecke": ((7,10),(75,80),(14,18)),
    "pavillon_glas": ((20,26),(15,20),(6,9)),
}
DACH = {"kulturzentrum": "welle_dachhaut", "pavillon_glas": "cafe_terrassendach"}
RASTER = {"glas_kuehl","glas_silber","glas_foyer"}


def require(ok,message):
    if not ok:
        raise ValueError(message)


def near(a,b,epsilon=.002):
    return abs(a-b)<=epsilon


def bounds(points):
    return tuple(tuple(op(v[i] for v in points) for i in range(3)) for op in (min,max))


def midpoint(points):
    return tuple(sum(p[i] for p in points)/len(points) for i in range(3))


@dataclass
class Piece:
    name: str
    mesh_id: object
    points: list
    tris: int
    pos: tuple
    angle: float
    roof: bool


def bridge_contract(by):
    deck, = by["gehdeck"]
    lo,hi = bounds(deck.points)
    require(near(hi[0]-lo[0],6) and near(hi[1],35) and near(lo[1],-35) and near(hi[2],0),
            "Brücke: Gehdeck 6 × 70 m, Oberkante auf Z = 0")
    require(len(by["bogen_stahl"])==2 and len(by["brueckenkopf"])==2,"Brücke: Bögen/Widerlager")
    arch_sides = set()
    for arch in by["bogen_stahl"]:
        rings = [midpoint(arch.points[i:i+12]) for i in range(0,len(arch.points),12)]
        a,top,b = rings[0],max(rings,key=lambda v:v[2]),rings[-1]
        require(near(a[1],-35) and near(b[1],35) and near(a[0],b[0]) and near(a[2],b[2]),
                "Brücke: Kämpfer und 70 m Stützweite")
        require(abs(a[0])-abs(top[0])>1.0 and a[0]*top[0]>0 and top[2]>12 and near(top[1],0),
                "Brücke: Bogenneigung oder Stich")
        arch_sides.add(math.copysign(1,a[0]))
    require(arch_sides=={-1,1},"Brücke: beidseitige Bögen")
    attached = set()
    for cable in by["haenger"]:
        foot,head = midpoint(cable.points[:8]),midpoint(cable.points[8:16])
        side = math.copysign(1,foot[0])
        rise = 1-(foot[1]/35)**2
        target = (side*(3.38-1.77*rise),foot[1],-.16+13.48*rise)
        require(math.dist(target,head)<.04 and abs(foot[0])<=3.37 and -.58<foot[2]<0,
                "Brücke: Hänger verfehlt Bogen oder Querträger")
        attached.add((side,round(foot[1],3)))
    require(len(attached)>=22,"Brücke: Hänger fehlen")


def features(name,by):
    if name!="bogenbruecke":
        require(bool(by["portal_vordach"]) and all(p.pos[1]<0 for p in by["portal_vordach"]),
                name+": Eingang muss nach Süden zeigen")
        require(len(by["tuer_glasfluegel"])==2*len(by["portal_vordach"]),name+": Türflügel")
        for p in by["tuer_glasfluegel"]:
            span = [(x-p.pos[0])*math.cos(p.angle)+(y-p.pos[1])*math.sin(p.angle) for x,y,_ in p.points]
            require(min(abs(min(span)),abs(max(span)))<.01 and max(span)-min(span)>1.,
                    name+": Türursprung außerhalb der Bandachse")
    if name=="turm_dreh":
        bands = sorted(by["dreh_deckenband"],key=lambda p:p.pos[2])
        require(len(bands)==len(by["dreh_glas"])==30 and bool(by["krone_lichtring"]),name+": Geschosse/Krone")
        require(all(near(b.angle-a.angle,math.radians(1.5),.00001) for a,b in zip(bands,bands[1:])),
                name+": Verdrehung pro Geschoss")
    elif name.startswith("turm_glas_"):
        tiers = sorted(by["staffel_glas"],key=lambda p:p.pos[2])
        widths = [bounds(p.points) for p in tiers]
        areas = [(hi[0]-lo[0])*(hi[1]-lo[1]) for lo,hi in widths]
        require(len(areas)==3 and areas[0]>areas[1]>areas[2],name+": Rücksprünge")
        require(len(by["arkade_pfeiler"])>=12 and len(by["lisene_sued_nord"])>=24,name+": Arkade/Lisenen")
    elif name=="wohnturm_balkon":
        positions = {(round(p.pos[0],2),round(p.pos[1],2)) for p in by["balkonplatte"]}
        plants = by["pflanztrog_busch"]
        require(len(positions)>=12 and len(by["balkon_handlauf"])==len(by["balkonplatte"])==16,
                name+": gestaffelte, umlaufende Balkone")
        require(len(plants)>=32 and 1<=len({p.mesh_id for p in plants})<=3,name+": Pflanzeninstanzen")
    elif name=="kulturzentrum":
        shell, = by["welle_dachhaut"]
        lo,hi = bounds(shell.points)
        require(hi[2]-lo[2]>6 and shell.roof and by["welle_stehfalze"][0].roof,name+": Wellendach")
        require(len(by["wasserspiegel"])>=1 and all(p.pos[1]<-15 for p in by["wasserspiegel"])
                and len(by["konzertsitz"])>=100 and bool(by["foyer_vorhangfassade"]),name+": Vorplatz/Saal/Foyer")
    elif name=="bueroriegel_design":
        floors = sorted(by["riegel_glas"],key=lambda p:p.pos[2])
        require(len({p.pos[2] for p in floors})==6 and len(by["keramiklamelle"])>=80,name+": Geschosse/Lamellen")
        sections = defaultdict(list)
        for x,y,_ in floors[0].points:
            sections[round(x,4)].append(y)
        centers = [(min(ys)+max(ys))/2 for ys in sections.values()]
        require(len(centers)>10 and max(centers)-min(centers)>10,name+": fehlende Grundrisskurve")
    elif name=="bogenbruecke":
        bridge_contract(by)
    else:
        require(len(by["treppenstufe"])>=20 and bool(by["cafe_theke"]),name+": Treppe/Tresen")
        require(any(p.roof for p in by["bistrotisch"]) and any(not p.roof for p in by["bistrotisch"])
                and len(by["pergola_holzlamelle"])>=10 and all(p.roof for p in by["pergola_holzlamelle"]),
                name+": Möblierung/Dachterrasse")


def contract(name,parts,roof_origin):
    require(parts and all(p.name.isascii() for p in parts),name+": Objekte/Namen")
    by = defaultdict(list)
    for p in parts:
        by[p.name].append(p)
    triangles = sum(p.tris for p in parts)
    unique = {p.mesh_id:p.tris for p in parts}
    require(0<triangles<=LIMIT,f"{name}: {triangles} Dreiecke einschließlich Instanzen")
    require(len(unique)<len(parts),name+": keine verknüpften Duplikate")
    points = [v for p in parts for v in p.points]
    lo,hi = bounds(points)
    size = tuple(b-a for a,b in zip(lo,hi))
    require(all(a<=x<=b for x,(a,b) in zip(size,SOLL[name])),f"{name}: Ausdehnung {size}")
    require(max(abs(lo[i]+hi[i]) for i in (0,1))<.04,name+": Grundriss nicht zentriert")
    require(near(lo[2],-2.4 if name=="bogenbruecke" else 0),f"{name}: min Z {lo[2]}")
    if name in DACH:
        require(roof_origin is not None and roof_origin[2]>0 and len(by[DACH[name]])==1 and
                by[DACH[name]][0].roof,name+": abnehmbares Dach fehlt")
    else:
        require(roof_origin is None and all(not p.roof for p in parts),name+": unerwartetes Dach")
    features(name,by)
    dx,dy,dz = size
    print(f"{name:20} {dx:6.2f} × {dy:5.2f} × {dz:6.2f} m   "
          f"Z {lo[2]:5.2f} … {hi[2]:6.2f}   {triangles:6} Dreiecke   "
          f"{sum(unique.values()):5} in geteilten/einmaligen Meshdaten",flush=True)


def polygon_area(points):
    # Vektorsumme der Dreiecksfächer; funktioniert auch an verrundeten, fast kollinearen Ecken.
    nx = ny = nz = 0.
    for (x,y,z),(a,b,c) in zip(points,points[1:]+points[:1]):
        nx += (y-b)*(z+c)
        ny += (z-c)*(x+a)
        nz += (x-a)*(y+b)
    return math.hypot(nx,ny,nz)*.5


def inspect_geometry(m,palette):
    require(m.verts and all(len(p)==3 and all(map(math.isfinite,p)) for p in m.verts),"Ungültige Koordinaten")
    require(len(m.faces)==len(m.materials)==len(m.uv)==len(m.smooth)>0,"Unvollständige Flächendaten")
    for face,mat,uv in zip(m.faces,m.materials,m.uv):
        require(mat in palette and len(face)==len(set(face))>=3,"Ungültige Material- oder Flächenzuordnung")
        require(min(face)>=0 and max(face)<len(m.verts),"Vertexindex außerhalb des Meshes")
        require(polygon_area([m.verts[i] for i in face])>1e-10,"Fläche ohne Inhalt")
        if mat in RASTER:
            require(uv and len(uv)==len(face) and all(math.isfinite(x) for pair in uv for x in pair)
                    and polygon_area([(u,v,0.) for u,v in uv])>1e-9,"Degenerierte Fassaden-UV")
    return sum(len(f)-2 for f in m.faces)


def geometry():
    mod = runpy.run_path(str(HERE/"design.py"))
    assets = mod["buildings"]()
    require(len(assets)==len(SOLL) and {s.name for s in assets}==set(SOLL),"Sammlungsliste")
    require(set(mod["SHOTS"])==set(SOLL),"Eine Schrägvorschau je Sammlung")
    cache = {}
    for s in assets:
        parts = []
        for p in s.parts:
            if p.mesh not in cache:
                cache[p.mesh] = inspect_geometry(p.mesh,mod["PALETTE"])
            cs,sn = math.cos(p.angle),math.sin(p.angle)
            points = [(p.pos[0]+cs*x-sn*y,p.pos[1]+sn*x+cs*y,p.pos[2]+z) for x,y,z in p.mesh.verts]
            parts.append(Piece(p.name,p.mesh,points,cache[p.mesh],p.pos,p.angle,p.roof))
        contract(s.name,parts,s.roof_origin)
    print("Geometrieprüfung ohne Blender bestanden.",flush=True)


def check_blender():
    import bpy

    scene = bpy.context.scene
    require(scene.unit_settings.system=="METRIC" and near(scene.unit_settings.scale_length,1),"Maßstab")
    require(scene.world is None,"Vorschauwelt in der Asset-Bibliothek")
    collections = {c.name:c for c in scene.collection.children if c.name!="_hilfe"}
    require(collections.keys()==SOLL.keys(),"Falsche Bausteinsammlungen")
    for o in bpy.data.objects:
        require(len(o.users_collection)==1 and o.users_collection[0].name in {*SOLL,"_hilfe"},
                o.name+": falsche Sammlung")
        if o.type in ("LIGHT","CAMERA"):
            require(o.users_collection[0].name=="_hilfe",o.name+": Licht/Kamera im Baustein")
    for img in bpy.data.images:
        if img.source in {"FILE","TILED","SEQUENCE","MOVIE"}:
            require(bool(img.packed_files),img.name+": externes Bild")
    for key in RASTER:
        mat = bpy.data.materials.get("design_"+key)
        require(mat is not None and mat.use_nodes,key+": Material fehlt")
        nodes = mat.node_tree.nodes
        bsdf = nodes.get("Principled BSDF")
        require(bsdf is not None and bsdf.inputs["Transmission Weight"].is_linked and
                any(n.type=="TEX_COORD" and n.outputs["UV"].is_linked for n in nodes),key+": Glas-/UV-Shader")
    deps = bpy.context.evaluated_depsgraph_get()
    facade_materials = {"design_"+k for k in RASTER}
    for name,col in collections.items():
        require(not col.hide_render and not col.children and col.instance_offset.length<.0001,
                name+": Ausblendung, Untersammlung oder Instanzversatz")
        roots = [o for o in col.objects if o.type=="EMPTY"]
        roof = roots[0] if roots else None
        require(len(roots)==int(name in DACH),name+": Dachhierarchie")
        if roof is not None:
            require(roof.name=="dach_"+name and roof.get("abnehmbar") and roof.children,name+": Dachmarkierung")
        parts = []
        for o in col.objects:
            if o==roof:
                continue
            require(o.type=="MESH" and not o.hide_render and o.parent in (None,roof),o.name+": Objektzustand")
            obj = o.evaluated_get(deps)
            mesh = obj.to_mesh(preserve_all_data_layers=True,depsgraph=deps)
            try:
                mesh.calc_loop_triangles()
                require(bool(mesh.loop_triangles) and bool(mesh.materials),o.name+": Mesh/Material fehlt")
                layer = mesh.uv_layers.active
                for face in mesh.polygons:
                    key = mesh.materials[face.material_index].name
                    if key in facade_materials:
                        require(layer is not None,o.name+": UV-Layer fehlt")
                        coords = [(*layer.uv[i].vector,0.) for i in face.loop_indices]
                        require(polygon_area(coords)>1e-9,o.name+": kollabierte Fassaden-UV")
                mat = obj.matrix_world
                vs = [tuple(mat @ v.co) for v in mesh.vertices]
                parts.append(Piece(o.name.split(".")[0],o.data.as_pointer(),vs,len(mesh.loop_triangles),
                                   tuple(mat.translation),obj.rotation_euler.z,roof is not None and o.parent==roof))
            finally:
                obj.to_mesh_clear()
        contract(name,parts,tuple(roof.location) if roof is not None else None)
    print("Blender-Bibliothek geprüft.",flush=True)


def check_images(names):
    for name in names:
        path = HERE/"vorschau"/(name+".png")
        with path.open("rb") as handle:
            require(handle.read(8)==b"\x89PNG\r\n\x1a\n",name+": PNG-Signatur")
            seen_data = False
            first = True
            while True:
                header = handle.read(8)
                require(len(header)==8,name+": PNG unvollständig")
                size,kind = struct.unpack(">I4s",header)
                data = handle.read(size)
                require(len(data)==size and handle.read(4)==struct.pack(">I",zlib.crc32(kind+data)),
                        name+": PNG-Prüfsumme")
                if first:
                    require(kind==b"IHDR" and size==13 and struct.unpack(">II",data[:8])==(1600,1000),
                            name+": Vorschauformat")
                    first = False
                if kind==b"IDAT" and size:
                    seen_data = True
                if kind==b"IEND":
                    require(seen_data and size==0 and not handle.read(1),name+": PNG-Bilddaten/Ende")
                    break
    print(f"{len(names)} PNG-Vorschauen, 1600 × 1000, geprüft.",flush=True)


if __name__=="__main__":
    if "--geometrie" in sys.argv:
        geometry()
    else:
        try:
            import bpy
        except ModuleNotFoundError:
            geometry()
        else:
            bpy.ops.wm.open_mainfile(filepath=str(HERE/"design.blend"))
            check_blender()
            if "--nur-blend" not in sys.argv:
                check_images(SOLL)

