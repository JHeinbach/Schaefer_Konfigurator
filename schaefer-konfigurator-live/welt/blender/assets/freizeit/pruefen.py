# Inhalt: Geometrieprüfung ohne Blender, Prüfung der gespeicherten Blender-Bibliothek und ihrer PNGs.
"""python3 /…/pruefen.py --geometrie
Blender -b --factory-startup --python-exit-code 1 --python /…/pruefen.py
Blender lädt freizeit.blend von Platte; nach -- optional --nur-blend für eine Bibliothek ohne Vorschauen.
"""
import math
import runpy
import struct
import sys
import zlib
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
# Grundriss-Soll, Höhenbereich, Dachnamen und unabhängig erwartete Modellteile.
SOLL = {
    "sporthalle": ((45,40),(9,12),{"dach_halle","dach_umkleide"},
                  ("spielfeldlinien","handballtor","basketballkorb","tuer_spind","tuer_schliessfach","sitzbank_buche")),
    "schwimmbad": ((60,35),(8,11),{"dach_hallenbad"},
                  ("sportbecken_25m_wasser","lehrbecken_wasser","bahnenleine","rutsche","tuer_spind","glasfront_sued")),
    "freibad": ((120,80),(5.8,10),set(),
               ("sportbecken_50m_wasser","nichtschwimmer_wasser","sprungbecken_wasser","sprungturm","liegewiese",
                "handtuch","sonnenschirm","badegast","kiosk")),
    "wohnhaus_lochblech": ((40,16),(18,21),set(),
                           ("penthouse","lochblech_balkon","lochblech_schiebeladen","dachterrasse_pflanztrog")),
    "parkhaus_lochblech": ((60,32),(14,16),set(),
                          ("auffahrtsrampe","lochblech_faltkassette","auto_parkdeck","einfahrt_portal")),
}
SHOTS = ("sporthalle_luftbild","sporthalle_ohne_dach","schwimmbad_luftbild","schwimmbad_ohne_dach",
         "freibad_luftbild","wohnhaus_lochblech_luftbild","parkhaus_lochblech_luftbild","wohnhaus_lochblech_balkone")

def require(ok, text):
    if not ok:
        raise ValueError(text)

def box_corners(verts):
    low=[min(v[i] for v in verts) for i in range(3)]
    high=[max(v[i] for v in verts) for i in range(3)]
    return [(x,y,z) for x in (low[0],high[0]) for y in (low[1],high[1]) for z in (low[2],high[2])]

def limits(verts):
    corners=box_corners(verts)
    return corners[0],corners[-1]

def contract(name, points, names, roofs, triangles):
    (width,depth),(bottom,top),roof_names,prefixes=SOLL[name]
    lo,hi=limits(points)
    dx,dy,dz=[b-a for a,b in zip(lo,hi)]
    require(abs(dx-width)<.85 and abs(dy-depth)<.85 and bottom<=dz<=top, f"{name}: Maße {(dx,dy,dz)}")
    require(abs(lo[2])<.025 and max(abs(lo[i]+hi[i]) for i in (0,1))<.8,f"{name}: Boden/Ursprung {lo} {hi}")
    require(0<triangles<=300000,f"{name}: {triangles} einzigartige Dreiecke")
    require(set(roofs)==roof_names,f"{name}: Dächer {set(roofs)}")
    for prefix in prefixes:
        require(any(n.startswith(prefix) for n in names),f"{name}: {prefix} fehlt")
    require(all(n.isascii() for n in names),f"{name}: Objektname mit Umlaut")
    print(f"{name:21s}  {dx:6.2f} × {dy:5.2f} × {dz:5.2f} m  |  {triangles:>7,d} Dreiecke"
          f"  |  min Z {lo[2]:.3f}",flush=True)

def geometry():
    mod=runpy.run_path(str(HERE/"freizeit.py"))
    buildings=mod["buildings"]()
    require([b.name for b in buildings]==list(SOLL),"Reihenfolge oder Sammlung fehlt")
    require(sorted(x[0] for x in mod["SHOTS"])==sorted(SHOTS),"Vorschauplan unvollständig")
    memo={}
    for s in buildings:
        bounds=[]
        used=set()
        for part in s.parts:
            mesh=part.mesh
            require(part.roof is None or part.roof in s.roofs,f"{part.name}: unbekanntes Dach")
            if isinstance(mesh,str):
                continue  # Schriftkurven werden im Blender-Lauf mit ausgewertet.
            if mesh not in memo:
                require(mesh.verts and mesh.faces and len(mesh.materials)==len(mesh.faces),part.name)
                require(set(mesh.materials)<=mod["PALETTE"].keys(),part.name+": unbekannter Werkstoff")
                require(all(math.isfinite(v) for xyz in mesh.verts for v in xyz),part.name+": Koordinaten")
                for face in mesh.faces:
                    require(len(face)==len(set(face))>=3,part.name+": doppelter Index")
                    require(min(face)>=0 and max(face)<len(mesh.verts),part.name+": Indexbereich")
                    a,b,c=[mesh.verts[i] for i in face[:3]]
                    area=math.hypot(*mod["cross"](mod["sub"](b,a),mod["sub"](c,a)))
                    require(area>1e-12,part.name+": degenerierte Fläche")
                memo[mesh]=(box_corners(mesh.verts),sum(len(f)-2 for f in mesh.faces))
            used.add(mesh)
            sn,cs=math.sin(part.angle),math.cos(part.angle)
            for x,y,z in memo[mesh][0]:
                bounds.append((part.pos[0]+cs*x-sn*y,part.pos[1]+sn*x+cs*y,part.pos[2]+z))
        contract(s.name,bounds,[p.name for p in s.parts],s.roofs,sum(memo[m][1] for m in used))
        for roof,origin in s.roofs.items():
            parts=[p for p in s.parts if p.roof==roof]
            skins=[p for p in parts if p.name.startswith("dachhaut")]
            require(len(skins)==1 and skins[0].pos==origin,roof+": Drehpunkt oder Dachhaut")
        if s.name=="wohnhaus_lochblech":
            sheets={p.mesh for p in s.parts if p.name.startswith("lochblech")}
            for mesh in sheets:
                edges=Counter(tuple(sorted((a,b))) for face in mesh.faces for a,b in zip(face,face[1:]+face[:1]))
                require(all(count==2 for count in edges.values()),"Lochblech: offener Rand")
                chi=len(mesh.verts)-len(edges)+len(mesh.faces)
                require(chi<=-20 and chi%2==0,"Lochblech: Durchbrüche fehlen")
        if s.name in ("schwimmbad","freibad"):
            for part in s.parts:
                if not part.name.startswith("sportbecken_") or not part.name.endswith("_wasser"):
                    continue
                low,high=limits(part.mesh.verts)
                expected=25 if s.name=="schwimmbad" else 50
                require(abs(high[0]-low[0]-expected)<.25,"Sportbecken: falsche Wasserlänge")
        if s.name=="parkhaus_lochblech":
            ramps=[p for p in s.parts if p.name=="auffahrtsrampe"]
            require(len(ramps)==4 and len({p.pos[2] for p in ramps})==4,"Rampen verbinden keine fünf Ebenen")
    print("Geometrieprüfung ohne Blender bestanden. Schrift und Shader prüft Blender.")

def check_blender():
    import bpy
    from mathutils import Vector
    scene=bpy.context.scene
    require(scene.unit_settings.system=="METRIC" and scene.unit_settings.scale_length==1,"Maßstab")
    require(scene.world is None,"Vorschauwelt in der Bibliothek")
    cols={c.name:c for c in scene.collection.children if c.name!="_hilfe"}
    require(cols.keys()==SOLL.keys(),"Sammlungen: "+str(list(cols)))
    for obj in scene.objects:
        require(len(obj.users_collection)==1 and obj.users_collection[0].name in {*SOLL,"_hilfe"},
                obj.name+": Sammlung")
        if obj.type in {"CAMERA","LIGHT"}:
            require(obj.users_collection[0].name=="_hilfe",obj.name+": Licht/Kamera im Baustein")
    for img in bpy.data.images:
        if img.source in {"FILE","TILED","SEQUENCE","MOVIE"}:
            require(bool(img.packed_files),img.name+": Bild nicht gepackt")
    deps=bpy.context.evaluated_depsgraph_get()
    for name,col in cols.items():
        require(all(abs(v)<1e-6 for v in col.instance_offset),name+": Instanzversatz")
        roofs={o.name:o for o in col.objects if o.get("abnehmbar")}
        for roof in roofs.values():
            require(roof.type=="EMPTY" and roof.name.startswith("dach") and roof.children,roof.name)
            require(all(c.users_collection[0]==col for c in roof.children),roof.name+": falsche Sammlung")
            skins=[c for c in roof.children if c.name.startswith("dachhaut")]
            require(len(skins)==1 and skins[0].location.length<.001,roof.name+": Traufhöhe")
        for obj in col.objects:
            if obj.name.startswith(("dachhaut","sheds_halle","brettschichtbinder","oberlicht_bad","dachbinder_bad","trennvorhang_")):
                require(obj.parent is not None and obj.parent.name in roofs,obj.name+": feste Dachkomponente")
        seen=set()
        points=[]
        tris=0
        for obj in col.objects:
            require(not obj.hide_render,obj.name+": ausgeblendet")
            if obj.type=="EMPTY":
                continue
            evaluated=obj.evaluated_get(deps)
            points.extend(evaluated.matrix_world@Vector(x) for x in evaluated.bound_box)
            if obj.data in seen:
                continue
            seen.add(obj.data)
            mesh=evaluated.to_mesh()
            try:
                require(mesh is not None and len(mesh.polygons)>0,obj.name+": leeres Mesh")
                mesh.calc_loop_triangles()
                tris+=len(mesh.loop_triangles)
            finally:
                evaluated.to_mesh_clear()
        contract(name,points,[o.name for o in col.objects],roofs,tris)
        require(any(o.type=="MESH" and o.data.users>1 for o in col.objects),name+": keine verknüpften Meshes")
        if name in ("freibad","parkhaus_lochblech"):
            prefix="badegast" if name=="freibad" else "auto_parkdeck"
            copies=[o for o in col.objects if o.name.startswith(prefix)]
            require(len(copies)>5 and len({o.data for o in copies})<len(copies),prefix+": Instanzen")
        if name=="wohnhaus_lochblech":
            floors=[o for o in col.objects if o.name.startswith("geschossdecke")]
            require(len(floors)==5 and "penthouse" in col.objects,"Geschosszahl inklusive Penthouse")
    for key in ("wasser","glas","stahlblech"):
        bsdf=bpy.data.materials["freizeit_"+key].node_tree.nodes.get("Principled BSDF")
        require(bsdf is not None,key+": Principled BSDF")
        if key=="stahlblech":
            require(bsdf.inputs["Alpha"].is_linked,key+": Rundlochmaske fehlt")
        else:
            require(bsdf.inputs["Transmission Weight"].default_value>.8,key+": Transmission fehlt")
        if key=="wasser":
            require(bsdf.inputs["Normal"].is_linked,key+": Wasserbump fehlt")
    print("Blender-Szenenprüfung bestanden.",flush=True)

def check_images(names):
    digests=set()
    for name in names:
        data=(HERE/"vorschau"/(name+".png")).read_bytes()
        require(data[:8]==b"\x89PNG\r\n\x1a\n",name+": PNG-Signatur")
        pos=8
        pixeldata=bytearray()
        chunks=[]
        while pos<len(data):
            n,tag=struct.unpack_from(">I4s",data,pos)
            payload=data[pos+8:pos+8+n]
            crc,=struct.unpack_from(">I",data,pos+n+8)
            require(crc==zlib.crc32(tag+payload),name+": beschädigtes PNG")
            if tag==b"IHDR":
                require(struct.unpack(">IIBBBBB",payload)==(1600,1000,8,2,0,0,0),name+": PNG-Format")
            if tag==b"IDAT":
                pixeldata.extend(payload)
            chunks.append(tag)
            pos+=n+12
        require(chunks[0]==b"IHDR" and chunks[-1]==b"IEND",name+": unvollständiges PNG")
        raw=zlib.decompress(pixeldata)
        require(len(raw)==1000*(1600*3+1) and len(set(raw))>12,name+": Bilddaten")
        signature=zlib.crc32(raw)
        require(signature not in digests,name+": doppeltes Bild")
        digests.add(signature)
    print(f"{len(digests)} PNGs mit 1600 × 1000 Pixeln geprüft.",flush=True)

if __name__=="__main__":
    if "--geometrie" in sys.argv:
        geometry()
    else:
        import bpy
        bpy.ops.wm.open_mainfile(filepath=str(HERE/"freizeit.blend"))
        check_blender()
        if "--nur-blend" not in sys.argv:
            check_images(SHOTS)

